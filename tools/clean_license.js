require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { licenseDirFromEnv } = require("./paths");

const dir = licenseDirFromEnv();
if (!fs.existsSync(dir)) {
  console.log("No license dir found:", dir);
  process.exit(0);
}

for (const f of ["private_key.b64", "public_key.b64", "license.json", "license.sig.b64", "state.json"]) {
  const p = path.join(dir, f);
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

console.log("🧹 Cleaned license bundle files in:", dir);
