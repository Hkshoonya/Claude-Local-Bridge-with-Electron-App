/**
 * Cloud API Server — Deploy on Linux/Unix or cloud to expose your Claude subscription as a personal API.
 *
 * Supports both:
 *   - Messages API (ANTHROPIC_API_KEY) — works in Docker, Render, any headless server
 *   - Claude CLI (USE_CLAUDE_CLI=1)   — on Linux/Unix VPS, install CLI and authenticate once
 *
 * Env:
 *   ANTHROPIC_API_KEY   — For Messages API. Get from console.anthropic.com
 *   USE_CLAUDE_CLI      — Set to 1 to use Claude CLI (OAuth). Requires CLI installed and authenticated.
 *   SERVER_API_KEY      — Optional. If set, clients must pass Authorization: Bearer <key>
 *   PORT                — Default 7331
 *   HOST                — Default 0.0.0.0 (listen on all interfaces)
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const express = require("express");
const cors = require("cors");
const path = require("path");

const USE_CLAUDE_CLI = process.env.USE_CLAUDE_CLI === "true" || process.env.USE_CLAUDE_CLI === "1";
const hasApiKey = Boolean(process.env.ANTHROPIC_API_KEY?.trim() && process.env.ANTHROPIC_API_KEY !== "your-api-key-here");

let Anthropic;
let useCliMode = false;
let cliRunner;

async function initBackend() {
  useCliMode = USE_CLAUDE_CLI || !hasApiKey;
  if (useCliMode) {
    try {
      cliRunner = require(path.join(__dirname, "..", "tools", "claude-cli-runner"));
      const ok = await cliRunner.isClaudeCLIAvailable();
      if (!ok) {
        useCliMode = false;
        cliRunner = null;
      }
    } catch (e) {
      useCliMode = false;
      cliRunner = null;
    }
  }
  if (!useCliMode) {
    Anthropic = (await import("@anthropic-ai/sdk")).default;
  }
}

async function getAnthropic() {
  if (!Anthropic) Anthropic = (await import("@anthropic-ai/sdk")).default;
  return new Anthropic();
}

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const PORT = Number(process.env.PORT || 7331);
const HOST = process.env.HOST || "0.0.0.0";
const SERVER_API_KEY = process.env.SERVER_API_KEY?.trim();

function requireApiKey(req, res, next) {
  if (!SERVER_API_KEY) return next();
  const h = req.header("authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (token !== SERVER_API_KEY) {
    return res.status(401).json({ ok: false, error: "Invalid or missing API key" });
  }
  next();
}

app.get("/health", (_req, res) =>
  res.json({
    ok: true,
    mode: "cloud",
    backend: useCliMode ? "cli" : "api",
    port: PORT,
  })
);

app.get("/agent", (_req, res) => {
  res.send(
    "Claude Personal API. POST { prompt: '...' } to /agent. " +
    (SERVER_API_KEY ? "Include Authorization: Bearer <SERVER_API_KEY>" : "No auth required.")
  );
});

app.post("/agent", requireApiKey, async (req, res) => {
  const prompt = String(req.body?.prompt || "");
  const model = req.body?.model || "claude-3-5-sonnet-20241022";

  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  if (res.flushHeaders) res.flushHeaders();

  try {
    if (useCliMode && cliRunner) {
      await cliRunner.runClaudeCLIStream(prompt, {
        cwd: path.join(__dirname, ".."),
        onChunk: (text) => res.write(JSON.stringify({ type: "text", text }) + "\n"),
      });
    } else {
      const anthropic = await getAnthropic();
      const stream = anthropic.messages.stream({
        model,
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      });
      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta?.text) {
          res.write(JSON.stringify({ type: "text", text: event.delta.text }) + "\n");
        }
      }
    }
    res.write(JSON.stringify({ type: "done" }) + "\n");
    res.end();
  } catch (err) {
    res.write(JSON.stringify({ type: "error", error: String(err?.message || err) }) + "\n");
    res.end();
  }
});

async function start() {
  await initBackend();

  if (!useCliMode && !hasApiKey) {
    console.error("ERROR: Either ANTHROPIC_API_KEY or Claude CLI (USE_CLAUDE_CLI=1) is required.");
    console.error("  - API: Get a key from https://console.anthropic.com/");
    console.error("  - CLI: Install Claude Code, authenticate, then set USE_CLAUDE_CLI=1");
    process.exit(1);
  }

  const backendMode = useCliMode ? "Claude CLI (OAuth)" : "Messages API";

  app.listen(PORT, HOST, () => {
    console.log(`Claude Personal API running on http://${HOST}:${PORT}`);
    console.log("Backend:", backendMode);
    console.log("Client auth:", SERVER_API_KEY ? "Bearer token required" : "None");
    console.log("");
    console.log("Test: curl -X POST -H 'Content-Type: application/json' \\");
    console.log(`  -d '{"prompt":"Hi"}' http://localhost:${PORT}/agent`);
    if (SERVER_API_KEY) {
      console.log("With auth: add -H 'Authorization: Bearer <SERVER_API_KEY>'");
    }
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
