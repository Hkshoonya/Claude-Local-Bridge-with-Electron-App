require("dotenv").config();
const fs = require("fs");
const path = require("path");
const ed = require("@noble/ed25519");
const { sha512 } = require("@noble/hashes/sha512");
const { licenseDirFromEnv } = require("../tools/paths");

ed.etc.sha512Sync = (...m) => sha512(ed.etc.concatBytes(...m));

function readLicenseBundle() {
  const dir = licenseDirFromEnv();
  const pubPath = path.join(dir, "public_key.b64");
  const licPath = path.join(dir, "license.json");
  const sigPath = path.join(dir, "license.sig.b64");

  if (!fs.existsSync(pubPath) || !fs.existsSync(licPath) || !fs.existsSync(sigPath)) {
    return { ok: false, error: `license bundle missing in ${dir}. Run: npm run init:license` };
  }
  const publicKey = Buffer.from(fs.readFileSync(pubPath, "utf8").trim(), "base64");
  const licenseJson = fs.readFileSync(licPath, "utf8");
  const sig = Buffer.from(fs.readFileSync(sigPath, "utf8").trim(), "base64");
  return { ok: true, dir, publicKey, licenseJson, sig };
}

function parseLicense(licenseJson) {
  try {
    return { ok: true, license: JSON.parse(licenseJson) };
  } catch {
    return { ok: false, error: "invalid license.json" };
  }
}

async function verifySignature(publicKey, licenseJson, sig) {
  const msg = new TextEncoder().encode(licenseJson);
  return ed.verify(sig, msg, publicKey);
}

module.exports = { readLicenseBundle, parseLicense, verifySignature };
