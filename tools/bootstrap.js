/**
 * First-time bootstrap: runs steps 1-3 on first launch, skips on subsequent runs if setup is valid.
 * Used by start.js (Flow 2 chat) and run_all.js (Flow 1 bridge).
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const rootDir = path.join(__dirname, "..");
const envPath = path.join(rootDir, ".env");
const envExamplePath = path.join(rootDir, ".env.example");
const statePath = path.join(rootDir, ".claude-bridge-setup.json");

function loadState() {
  try {
    const raw = fs.readFileSync(statePath, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveState(state) {
  try {
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2), "utf8");
  } catch (e) {
    console.warn("Could not save setup state:", e.message);
  }
}

/** Step 1: Ensure .env exists (copy from .env.example if missing) */
function ensureEnv() {
  if (fs.existsSync(envPath)) return { created: false };
  if (!fs.existsSync(envExamplePath)) {
    return { created: false, error: ".env.example not found" };
  }
  fs.copyFileSync(envExamplePath, envPath);
  return { created: true };
}

/** Step 1b (bridge flow only): Ensure license exists */
function ensureLicense() {
  const { licenseDirFromEnv } = require("./paths");
  const licenseDir = licenseDirFromEnv();
  const licensePath = path.join(licenseDir, "license.json");
  if (fs.existsSync(licensePath)) return { created: false };
  const r = spawnSync(process.execPath, [path.join(__dirname, "init_license.js")], {
    cwd: rootDir,
    stdio: "inherit",
    env: process.env,
  });
  if (r.status !== 0) return { created: false, error: "License init failed" };
  return { created: true };
}

/** Step 2: Verify backend (API key or CLI) is available */
async function verifyBackend() {
  require("dotenv").config({ path: envPath });

  const useCli = process.env.USE_CLAUDE_CLI === "true" || process.env.USE_CLAUDE_CLI === "1";
  const hasKey = Boolean(process.env.ANTHROPIC_API_KEY?.trim() && process.env.ANTHROPIC_API_KEY !== "your-api-key-here");

  if (useCli || !hasKey) {
    const cliRunner = require(path.join(__dirname, "claude-cli-runner"));
    const ok = await cliRunner.isClaudeCLIAvailable();
    if (ok) return { ok: true, mode: "cli" };
    if (!hasKey) {
      return {
        ok: false,
        mode: "cli",
        error: "Claude CLI not found. Install: winget install Anthropic.ClaudeCode (Windows) or brew install --cask claude-code (macOS). Then add USE_CLAUDE_CLI=1 to .env",
      };
    }
  }

  if (hasKey) return { ok: true, mode: "api" };
  return {
    ok: false,
    error: "No backend. Add ANTHROPIC_API_KEY to .env (get from console.anthropic.com) or install Claude CLI and set USE_CLAUDE_CLI=1",
  };
}

/** Quick check: is the previously-validated backend still available? */
async function quickCheck(state) {
  if (!state?.ok || !state?.mode) return false;
  if (state.flow === "bridge") {
    const { licenseDirFromEnv } = require("./paths");
    const licensePath = path.join(licenseDirFromEnv(), "license.json");
    if (!fs.existsSync(licensePath)) return false;
  }
  if (state.mode === "api") {
    require("dotenv").config({ path: envPath });
    return Boolean(process.env.ANTHROPIC_API_KEY?.trim() && process.env.ANTHROPIC_API_KEY !== "your-api-key-here");
  }
  const cliRunner = require(path.join(__dirname, "claude-cli-runner"));
  return cliRunner.isClaudeCLIAvailable();
}

/**
 * Run bootstrap. On first run: steps 1-3. On subsequent runs: skip if state valid.
 * @param {Object} opts - { flow: "chat"|"bridge", silent: boolean }
 * @returns {Promise<{skip: boolean, error?: string}>}
 */
async function runBootstrap(opts = {}) {
  const { flow = "chat", silent = false } = opts;
  const log = (msg) => { if (!silent) console.log(msg); };

  const state = loadState();
  if (state?.ok) {
    const stillOk = await quickCheck(state);
    if (stillOk) return { skip: true, mode: state.mode };
  }

  log("");
  log("=== First-time setup (or re-check) ===");

  // Step 1
  log("Step 1: Checking .env...");
  const envResult = ensureEnv();
  if (envResult.created) log("  Created .env from .env.example");
  else if (envResult.error) {
    log("  " + envResult.error);
  } else log("  .env exists");

  // Reload env (in case we just created .env) before license/backend checks
  require("dotenv").config({ path: envPath });

  // Step 2 (bridge only): license
  if (flow === "bridge") {
    log("Step 2: Checking license...");
    const licResult = ensureLicense();
    if (licResult.created) log("  Created dev license");
    else if (licResult.error) log("  " + licResult.error);
    else log("  License exists");
  }

  // Step 3
  log(flow === "bridge" ? "Step 3: Verifying backend (API key or Claude CLI)..." : "Step 2: Verifying backend (API key or Claude CLI)...");
  const backend = await verifyBackend();
  if (!backend.ok) {
    log("  FAIL:", backend.error);
    return { skip: false, error: backend.error };
  }
  log("  OK:", backend.mode === "cli" ? "Claude CLI (OAuth)" : "Messages API");

  // Mark setup complete
  log(flow === "bridge" ? "Step 4: Setup complete." : "Step 3: Setup complete.");
  saveState({
    ok: true,
    mode: backend.mode,
    flow,
    setupAt: new Date().toISOString(),
  });

  log("=== Ready ===\n");
  return { skip: false };
}

module.exports = { runBootstrap, loadState, saveState };
