/**
 * Verify Claude CLI mode is set up correctly (Conductor-style, no API key).
 * Run: node tools/verify-cli-mode.js
 */
require("dotenv").config();
const path = require("path");

const runner = require(path.join(__dirname, "claude-cli-runner"));

(async () => {
  console.log("Verifying Claude CLI mode...\n");

  const useCli = process.env.USE_CLAUDE_CLI === "true" || process.env.USE_CLAUDE_CLI === "1";
  const hasKey = Boolean(process.env.ANTHROPIC_API_KEY?.trim());

  console.log("  USE_CLAUDE_CLI:", process.env.USE_CLAUDE_CLI || "(not set)");
  console.log("  ANTHROPIC_API_KEY:", hasKey ? "(set)" : "(not set)");
  console.log("");

  const ok = await runner.isClaudeCLIAvailable();
  if (!ok) {
    console.error("  FAIL: Claude CLI not found on PATH.");
    console.error("");
    console.error("  Install Claude Code:");
    if (process.platform === "win32") {
      console.error("    winget install Anthropic.ClaudeCode");
      console.error("    (then restart the terminal)");
    } else if (process.platform === "darwin") {
      console.error("    brew install --cask claude-code");
    } else {
      console.error("    https://claude.ai/download");
    }
    console.error("");
    console.error("  Then add USE_CLAUDE_CLI=1 to .env");
    process.exit(1);
  }
  console.log("  OK: Claude CLI found");

  if (!useCli && !hasKey) {
    console.log("");
    console.log("  Tip: Add USE_CLAUDE_CLI=1 to .env to use CLI (OAuth, no API key)");
  }
  if (useCli) {
    console.log("  Mode: CLI (OAuth) - no API key needed");
  }

  console.log("");
  console.log("=== CLI mode verified ===");
})().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
