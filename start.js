require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const { spawn } = require('child_process');
const path = require('path');
const { runBootstrap } = require('./tools/bootstrap');

const rootDir = __dirname;
const electronDir = path.join(rootDir, 'claude-electron-agent');
const uiDir = path.join(rootDir, 'claude-chat-ui');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

(async () => {
  console.log("==================================================");
  console.log("Claude Agent & Next.js Chat Interface");
  console.log("==================================================");

  const result = await runBootstrap({ flow: "chat" });
  if (result.error) {
    console.error("\nSetup failed:", result.error);
    console.error("\nEdit .env and run again, or run: npm run verify:cli");
    process.exit(1);
  }
  if (!result.skip) {
    console.log("");
  }

  console.log("Starting app...\n");

  // 1. Start Next.js App
  console.log("[1/2] Launching Next.js UI Server (localhost:3000)...");
  const nextProcess = spawn(npmCmd, ['run', 'dev'], {
      cwd: uiDir,
      shell: true,
      stdio: 'inherit'
  });

  // 2. Start Electron App
  console.log("[2/2] Launching Claude Electron Bridge (localhost:4000)...");
  const electronProcess = spawn(npmCmd, ['start'], {
      cwd: electronDir,
      shell: true,
      stdio: 'inherit'
  });

  let isShuttingDown = false;

  function killProcess(proc) {
      if (!proc || !proc.pid) return;
      try {
          proc.kill('SIGTERM');
      } catch (e) { }
  }

  function shutdown() {
      if (isShuttingDown) return;
      isShuttingDown = true;
      console.log("\n==================================================");
      console.log("Shutting down all processes safely...");

      killProcess(electronProcess);
      killProcess(nextProcess);

      console.log("Processes terminated. Exiting.");
      console.log("==================================================");
      process.exit(0);
  }

  // Listen for termination signals from terminal
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // If Electron app is closed by the user, shutdown everything identically
  electronProcess.on('exit', () => {
      console.log("\nElectron bridge closed by user.");
      shutdown();
  });

  // If Next.js crashes or closes
  nextProcess.on('exit', () => {
      console.log("\nNext.js server stopped unexpectedly.");
      shutdown();
  });
})();
