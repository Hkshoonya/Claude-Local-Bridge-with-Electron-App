const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { app, BrowserWindow, ipcMain } = require("electron");

// Express API
const express = require("express");
const cors = require("cors");
const apiCmd = express();

const PORT = process.env.PORT || 4000;

// Conductor-style: use CLI (OAuth) when USE_CLAUDE_CLI=true or no API key; else Messages API
const USE_CLAUDE_CLI = process.env.USE_CLAUDE_CLI === "true" || process.env.USE_CLAUDE_CLI === "1";
const hasApiKey = Boolean(process.env.ANTHROPIC_API_KEY?.trim());

let anthropic;
let useCliMode = false;
let cliRunner;
let win;

// API Configuration
apiCmd.use(cors());
apiCmd.use(express.json());

apiCmd.get("/agent", (req, res) => {
    res.send("Claude Agent API is running! Please send a POST request with { prompt: '...' } to this endpoint.");
});

async function runAgentStream(prompt, onChunk, onError) {
    if (useCliMode && cliRunner) {
        const { runClaudeCLIStream } = cliRunner;
        await runClaudeCLIStream(prompt, {
            cwd: path.join(__dirname, ".."),
            onChunk: (text) => {
                if (onChunk) onChunk(text);
            },
        });
    } else if (anthropic) {
        const stream = anthropic.messages.stream({
            model: "claude-3-5-sonnet-20241022",
            max_tokens: 4096,
            messages: [{ role: "user", content: String(prompt || "") }],
        });
        for await (const event of stream) {
            if (event.type === "content_block_delta" && event.delta?.text) {
                if (onChunk) onChunk(event.delta.text);
            }
        }
    } else {
        throw new Error("No backend available (CLI not found, API key not set)");
    }
}

apiCmd.post("/agent", async (req, res) => {
    const { prompt } = req.body;
    if (!anthropic && !useCliMode) return res.status(503).json({ error: "Backend not ready (load SDK or enable CLI)" });

    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (res.flushHeaders) res.flushHeaders();

    try {
        await runAgentStream(prompt, (text) => {
            const line = JSON.stringify({ type: "text", text }) + "\n";
            if (win) win.webContents.send("agent:event", { type: "text", text });
            res.write(line);
        });
        res.write(JSON.stringify({ type: "done" }) + "\n");
        res.end();
    } catch (err) {
        const errMsg = err?.message || String(err);
        if (win) win.webContents.send("agent:event", { type: "error", error: errMsg });
        res.write(JSON.stringify({ type: "error", error: errMsg }) + "\n");
        res.end();
    }
});

function createWindow() {
    win = new BrowserWindow({
        width: 980,
        height: 720,
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            preload: path.join(__dirname, "preload.js"),
        },
    });

    const loadNext = () => {
        win.loadURL("http://localhost:3000").catch(() => {
            console.log("Waiting for Next.js to be ready on port 3000...");
            setTimeout(loadNext, 2000);
        });
    };
    loadNext();
}

app.whenReady().then(async () => {
    useCliMode = USE_CLAUDE_CLI || !hasApiKey;
    if (useCliMode) {
        cliRunner = require(path.join(__dirname, "..", "tools", "claude-cli-runner"));
        const ok = await cliRunner.isClaudeCLIAvailable();
        if (!ok) {
            console.warn("Claude CLI not found on PATH. Install: winget install Anthropic.ClaudeCode (or brew install --cask claude-code). Falling back to Messages API if key set.");
            useCliMode = false;
            cliRunner = null;
        } else {
            console.log("Using Claude CLI (Conductor-style, OAuth) - no API key needed");
        }
    }
    if (!useCliMode && hasApiKey) {
        try {
            const { default: Anthropic } = await import("@anthropic-ai/sdk");
            anthropic = new Anthropic();
            console.log("Anthropic SDK loaded (Messages API)");
        } catch (err) {
            console.error("Failed to load SDK:", err);
        }
    }
    if (!anthropic && !useCliMode) {
        console.warn("No backend: set ANTHROPIC_API_KEY or USE_CLAUDE_CLI=1 with claude CLI installed");
    }
    apiCmd.listen(PORT, () => {
        console.log(`Local Agent API running on http://localhost:${PORT}`);
    });
    createWindow();
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

ipcMain.handle("agent:run", async (_evt, payload) => {
    if (!anthropic && !useCliMode) return { ok: false, error: "Backend not ready" };

    const { prompt } = payload || {};
    let finalText = "";
    try {
        await runAgentStream(prompt, (text) => {
            finalText += text;
            win?.webContents.send("agent:event", { type: "text", text });
        });
        return { ok: true, text: finalText };
    } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
    }
});
