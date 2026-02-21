require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { licenseDirFromEnv } = require("../tools/paths");

function statePath() {
  return path.join(licenseDirFromEnv(), "state.json");
}

function loadState() {
  const p = statePath();
  if (!fs.existsSync(p)) return { last_seen_time_ms: null };
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return { last_seen_time_ms: null };
  }
}

function saveState(state) {
  const p = statePath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(state, null, 2), "utf8");
}

module.exports = { loadState, saveState };
