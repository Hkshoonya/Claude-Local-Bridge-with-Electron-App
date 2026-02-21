/**
 * Generates an Ed25519 keypair + a signed license valid for 15 days.
 * Everything is offline. Keys are stored in LICENSE_DIR (defaults to ~/.claude_local_bridge_license).
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const ed = require("@noble/ed25519");
const { sha512 } = require("@noble/hashes/sha512");
const { licenseDirFromEnv } = require("./paths");

ed.etc.sha512Sync = (...m) => sha512(ed.etc.concatBytes(...m));

function b64(buf) {
  return Buffer.from(buf).toString("base64");
}
function iso(d) {
  return new Date(d).toISOString();
}

(async () => {
  const licenseDir = licenseDirFromEnv();
  fs.mkdirSync(licenseDir, { recursive: true });

  const priv = crypto.randomBytes(32);
  const pub = await ed.getPublicKey(priv);

  const now = new Date();
  const expires = new Date(now.getTime() + 15 * 24 * 3600 * 1000);

  const license = {
    license_id: "DEV-" + iso(now).slice(0, 10).replace(/-/g, "") + "-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
    issued_at: iso(now),
    expires_at: iso(expires),
    device_hint: os.hostname()
  };

  const licenseJson = JSON.stringify(license, Object.keys(license).sort(), 2);
  const msg = new TextEncoder().encode(licenseJson);

  const sig = await ed.sign(msg, priv);

  fs.writeFileSync(path.join(licenseDir, "private_key.b64"), b64(priv), "utf8");
  fs.writeFileSync(path.join(licenseDir, "public_key.b64"), b64(pub), "utf8");
  fs.writeFileSync(path.join(licenseDir, "license.json"), licenseJson, "utf8");
  fs.writeFileSync(path.join(licenseDir, "license.sig.b64"), b64(sig), "utf8");

  console.log("✅ License bundle created:");
  console.log("   " + licenseDir);
  console.log("");
  console.log("License:");
  console.log(licenseJson);
})();
