/**
 * Starts the local bridge and then Electron.
 * - If Electron exits, bridge is stopped.
 * - CTRL+C stops everything.
 * - Runs bootstrap on first launch (steps 1-3), skips if setup valid.
 */
require("dotenv").config();
const { spawn } = require("child_process");
const path = require("path");
const { runBootstrap } = require("./bootstrap");

function spawnNode(scriptRel) {
  return spawn(process.execPath, [path.join(__dirname, "..", scriptRel)], {
    stdio: "inherit",
    env: process.env,
  });
}

function spawnElectron() {
  const electronBin = path.join(__dirname, "..", "node_modules", ".bin", process.platform === "win32" ? "electron.cmd" : "electron");
  return spawn(electronBin, [path.join(__dirname, "..")], {
    stdio: "inherit",
    env: process.env,
    shell: true
  });
}

(async () => {
  const result = await runBootstrap({ flow: "bridge" });
  if (result.error) {
    console.error("\nSetup failed:", result.error);
    console.error("\nEdit .env and run again.");
    process.exit(1);
  }
  if (!result.skip) console.log("");

  const bridge = spawnNode("bridge/bridge.js");
  await new Promise((r) => setTimeout(r, 450));
  const electron = spawnElectron();

  function shutdown() {
    try { electron.kill(); } catch { }
    try { bridge.kill(); } catch { }
    process.exit(0);
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  electron.on("exit", shutdown);
})();
