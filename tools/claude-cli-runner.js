/**
 * Conductor-style Claude CLI runner.
 * Spawns the official `claude` CLI and parses stdout instead of using the Messages API.
 * Uses the CLI's native OAuth (Claude Code subscription) - no ANTHROPIC_API_KEY needed.
 *
 * Requires: claude CLI installed (winget install Anthropic.ClaudeCode, brew install --cask claude-code, or npm i -g @anthropic-ai/claude-code)
 *
 * Windows: Uses shell:true so claude/claude.cmd is resolved via PATH. Ensure Claude Code is in PATH.
 */
const { spawn } = require("child_process");

const isWin = process.platform === "win32";
const CLI_CMD = "claude";

/** Spawn options for Windows compatibility - shell:true resolves .cmd/.bat in PATH */
function spawnOpts(opts = {}) {
  const base = { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env }, ...opts };
  if (isWin) base.shell = true;
  return base;
}

/**
 * Run prompt through claude CLI and collect full response (non-streaming).
 * @param {string} prompt
 * @param {Object} [opts] - { cwd }
 * @returns {Promise<{text: string, error?: string}>}
 */
function runClaudeCLIComplete(prompt, opts = {}) {
  const { cwd = process.cwd() } = opts;

  return new Promise((resolve, reject) => {
    const args = ["-p", String(prompt || "").trim() || "Hi", "--output-format", "json", "--no-session-persistence"];
    const proc = spawn(CLI_CMD, args, spawnOpts({ cwd }));

    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (chunk) => (stdout += chunk.toString()));
    proc.stderr.on("data", (chunk) => (stderr += chunk.toString()));

    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`claude CLI exited with code ${code}. stderr: ${stderr.slice(-500)}`));
        return;
      }
      try {
        const obj = JSON.parse(stdout);
        const text = obj.result ?? obj.text ?? "";
        resolve({ text: String(text).trim() });
      } catch (e) {
        reject(new Error(`Failed to parse claude output: ${e.message}. stdout: ${stdout.slice(-500)}`));
      }
    });
  });
}

/**
 * Run prompt through claude CLI and stream text chunks via callback.
 * @param {string} prompt
 * @param {Object} opts - { cwd, onChunk: (text) => void }
 * @returns {Promise<{text: string}>}
 */
function runClaudeCLIStream(prompt, opts = {}) {
  const { cwd = process.cwd(), onChunk } = opts;

  return new Promise((resolve, reject) => {
    const args = [
      "-p",
      String(prompt || "").trim() || "Hi",
      "--output-format",
      "stream-json",
      "--verbose",
      "--include-partial-messages",
      "--no-session-persistence",
    ];
    const proc = spawn(CLI_CMD, args, spawnOpts({ cwd }));

    let buffer = "";
    let fullText = "";

    proc.stdout.on("data", (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const obj = JSON.parse(line);
          if (obj.type === "stream_event" && obj.event?.delta?.type === "text_delta" && obj.event.delta.text) {
            fullText += obj.event.delta.text;
            if (typeof onChunk === "function") onChunk(obj.event.delta.text);
          }
        } catch (_) {}
      }
    });

    proc.stderr.on("data", (chunk) => process.stderr.write(chunk));

    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`claude CLI exited with code ${code}`));
      } else {
        resolve({ text: fullText });
      }
    });
  });
}

/**
 * Check if claude CLI is available on PATH.
 * @returns {Promise<boolean>}
 */
function isClaudeCLIAvailable() {
  const tryCmd = (cmd) =>
    new Promise((resolve) => {
      const proc = spawn(cmd, ["--version"], spawnOpts());
      proc.on("error", () => resolve(false));
      proc.on("close", (code) => resolve(code === 0));
    });
  return tryCmd(CLI_CMD).then((ok) => {
    if (ok) return true;
    if (isWin) return tryCmd("claude.cmd");
    return false;
  });
}

module.exports = {
  runClaudeCLIComplete,
  runClaudeCLIStream,
  isClaudeCLIAvailable,
  CLI_CMD,
};
