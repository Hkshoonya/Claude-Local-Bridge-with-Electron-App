/**
 * Test auth flow and verify token works.
 * Usage: node test_auth_token.js
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { licenseDirFromEnv } = require("./tools/paths");

const PORT = process.env.BRIDGE_PORT || 7331;
const BASE = `http://127.0.0.1:${PORT}`;

(async () => {
  console.log("1. Testing /health...");
  const health = await fetch(`${BASE}/health`).then((r) => r.json()).catch(() => null);
  if (!health?.ok) {
    console.error("   FAIL: Bridge not reachable. Start with: npm run bridge");
    process.exit(1);
  }
  console.log("   OK", health);

  const dir = licenseDirFromEnv();
  const licensePath = path.join(dir, "license.json");
  const sigPath = path.join(dir, "license.sig.b64");
  if (!fs.existsSync(licensePath) || !fs.existsSync(sigPath)) {
    console.error("   FAIL: License missing. Run: npm run init:license");
    process.exit(1);
  }

  const licenseJson = fs.readFileSync(licensePath, "utf8");
  const sigB64 = fs.readFileSync(sigPath, "utf8").trim();

  console.log("\n2. POST /auth (license)...");
  const authRes = await fetch(`${BASE}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ licenseJson, sigB64 }),
  });
  const auth = await authRes.json();

  if (!authRes.ok || !auth.ok) {
    console.error("   FAIL:", auth?.error || authRes.status);
    process.exit(1);
  }

  const token = auth.token;
  console.log("   OK - token received");
  console.log("   Token (first 24 chars):", token.slice(0, 24) + "...");
  console.log("   Expires:", new Date(auth.expMs).toISOString());

  // Export for shell: echo so caller can eval
  process.env.BRIDGE_AUTH_TOKEN = token;
  console.log("\n3. BRIDGE_AUTH_TOKEN set in process.env (length:", token.length, ")");

  console.log("\n4. POST /agent with Bearer token...");
  const agentRes = await fetch(`${BASE}/agent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
    },
    body: JSON.stringify({ prompt: "Reply with: OK" }),
  });

  if (!agentRes.ok) {
    console.error("   FAIL:", agentRes.status, await agentRes.text());
    process.exit(1);
  }

  let output = "";
  const reader = agentRes.body.getReader();
  const decoder = new TextDecoder();
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value);
    for (const line of chunk.split("\n").filter(Boolean)) {
      try {
        const obj = JSON.parse(line);
        if (obj.type === "text" && obj.text) output += obj.text;
        if (obj.type === "error") {
          console.error("   Agent error:", obj.error);
          process.exit(1);
        }
      } catch {}
    }
  }

  console.log("   OK - agent response:", output.trim() || "(stream received)");
  console.log("\n=== Auth token test PASSED ===");
})();
