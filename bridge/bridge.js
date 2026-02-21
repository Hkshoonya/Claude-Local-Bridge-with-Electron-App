require("dotenv").config();
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const path = require("path");
const { readLicenseBundle, parseLicense, verifySignature } = require("./license");
const { loadState, saveState } = require("./state");

const USE_CLAUDE_CLI = process.env.USE_CLAUDE_CLI === "true" || process.env.USE_CLAUDE_CLI === "1";
const hasApiKey = Boolean(process.env.ANTHROPIC_API_KEY?.trim());

let Anthropic;
let useCliMode = false;
let cliRunner;

async function initBackend() {
  useCliMode = USE_CLAUDE_CLI || !hasApiKey;
  if (useCliMode) {
    cliRunner = require(path.join(__dirname, "..", "tools", "claude-cli-runner"));
    const ok = await cliRunner.isClaudeCLIAvailable();
    if (!ok) {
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

const BRIDGE_PORT = Number(process.env.BRIDGE_PORT || 7331);

// Sessions
const sessions = new Map();
function newSession(hours = 12) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expMs = Date.now() + hours * 3600_000;
  sessions.set(token, { expMs });
  return { token, expMs };
}
function requireSession(req, res, next) {
  const h = req.header("authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  const s = sessions.get(token);
  if (!s) return res.status(401).json({ ok: false, error: "no session" });
  if (Date.now() > s.expMs) { sessions.delete(token); return res.status(401).json({ ok: false, error: "session expired" }); }
  next();
}

// Non-bricking
const CLOCK_ROLLBACK_TOLERANCE_MS = 6 * 3600_000;
const EXPIRY_GRACE_MS = 48 * 3600_000;

function checkTimeSanityAndUpdateState() {
  const state = loadState();
  const n = Date.now();

  let clockRollbackSuspicious = false;
  if (typeof state.last_seen_time_ms === "number") {
    if (n + CLOCK_ROLLBACK_TOLERANCE_MS < state.last_seen_time_ms) {
      clockRollbackSuspicious = true;
    }
  }

  saveState({ last_seen_time_ms: Math.max(state.last_seen_time_ms || 0, n) });
  return { clockRollbackSuspicious };
}

async function verifyLicenseBundleOrFail(licenseJsonFromClient, sigB64FromClient) {
  const bundle = readLicenseBundle();
  if (!bundle.ok) return bundle;

  if (licenseJsonFromClient !== bundle.licenseJson) {
    return { ok: false, error: "license mismatch (client license.json differs from local license.json)" };
  }
  const sigClient = Buffer.from(String(sigB64FromClient || "").trim(), "base64");
  if (!sigClient.length) return { ok: false, error: "missing signature" };

  if (sigClient.length !== bundle.sig.length || !crypto.timingSafeEqual(sigClient, bundle.sig)) {
    return { ok: false, error: "signature mismatch (client signature differs from local signature)" };
  }

  const parsed = parseLicense(bundle.licenseJson);
  if (!parsed.ok) return parsed;

  const okSig = await verifySignature(bundle.publicKey, bundle.licenseJson, bundle.sig);
  if (!okSig) return { ok: false, error: "invalid license signature" };

  const expMs = Date.parse(parsed.license.expires_at);
  if (!Number.isFinite(expMs)) return { ok: false, error: "invalid expires_at" };

  const n = Date.now();
  if (n > expMs + EXPIRY_GRACE_MS) {
    return { ok: false, error: "license expired (beyond grace)" };
  }

  return { ok: true, license: parsed.license };
}

app.get("/health", (_req, res) => res.json({ ok: true, port: BRIDGE_PORT }));

app.post("/auth", async (req, res) => {
  const { clockRollbackSuspicious } = checkTimeSanityAndUpdateState();
  const licenseJson = String(req.body?.licenseJson || "");
  const sigB64 = String(req.body?.sigB64 || "");

  const v = await verifyLicenseBundleOrFail(licenseJson, sigB64);
  if (!v.ok) return res.status(401).json({ ok: false, error: v.error, clockRollbackSuspicious });

  const { token, expMs } = newSession(12);
  return res.json({
    ok: true,
    token,
    expMs,
    clockRollbackSuspicious,
    license: { license_id: v.license.license_id, expires_at: v.license.expires_at }
  });
});

app.post("/agent", requireSession, async (req, res) => {
  const prompt = String(req.body?.prompt || "");

  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  if (res.flushHeaders) res.flushHeaders();

  try {
    if (useCliMode && cliRunner) {
      await cliRunner.runClaudeCLIStream(prompt, {
        cwd: process.cwd(),
        onChunk: (text) => res.write(JSON.stringify({ type: "text", text }) + "\n"),
      });
    } else {
      const anthropic = await getAnthropic();
      const stream = anthropic.messages.stream({
        model: req.body?.model || "claude-3-5-sonnet-20241022",
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }]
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

initBackend().then(() => {
  app.listen(BRIDGE_PORT, "127.0.0.1", () => {
    console.log(`✅ Bridge listening on http://127.0.0.1:${BRIDGE_PORT}`);
    console.log(`License dir: ${require("../tools/paths").licenseDirFromEnv()}`);
    if (useCliMode) console.log("Mode: Claude CLI (OAuth) - no API key");
    else console.log("Mode: Messages API");
  });
});
