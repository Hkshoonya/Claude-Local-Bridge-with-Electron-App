const os = require("os");
const path = require("path");

function defaultLicenseDir() {
  const home = os.homedir();
  return path.join(home, ".claude_local_bridge_license");
}

function licenseDirFromEnv() {
  return process.env.LICENSE_DIR && process.env.LICENSE_DIR.trim()
    ? process.env.LICENSE_DIR.trim()
    : defaultLicenseDir();
}

module.exports = { defaultLicenseDir, licenseDirFromEnv };
