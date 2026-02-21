// Test Flow 1 bridge: auth + agent
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { licenseDirFromEnv } = require("./tools/paths");

const PORT = process.env.BRIDGE_PORT || 7331;
const BASE = `http://127.0.0.1:${PORT}`;
const prompt = process.argv[2] || "Reply with exactly: Hello from Claude.";

(async () => {
  const dir = licenseDirFromEnv();
  const licenseJson = fs.readFileSync(path.join(dir, "license.json"), "utf8");
  const sigB64 = fs.readFileSync(path.join(dir, "license.sig.b64"), "utf8").trim();

  console.log("1. Authenticating...");
  const authRes = await fetch(`${BASE}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ licenseJson, sigB64 }),
  });
  const auth = await authRes.json();
  if (!authRes.ok || !auth.ok) {
    console.error("Auth failed:", auth?.error || authRes.status);
    process.exit(1);
  }
  console.log("   OK, token received");

  console.log("2. Sending prompt:", prompt);
  const agentRes = await fetch(`${BASE}/agent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${auth.token}`,
    },
    body: JSON.stringify({ prompt }),
  });
  if (!agentRes.ok) {
    console.error("Agent error:", agentRes.status, await agentRes.text());
    process.exit(1);
  }

  console.log("3. Response stream:");
  const reader = agentRes.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      const obj = JSON.parse(line);
      if (obj.type === "event" && obj.msg) {
        const m = obj.msg;
        if (typeof m === "string") process.stdout.write(m);
        else if (m.result) process.stdout.write(String(m.result));
        else if (m.content && typeof m.content === "string") process.stdout.write(m.content);
        else if (Array.isArray(m.content)) {
          for (const p of m.content) if (p?.text) process.stdout.write(p.text);
        }
      }
      if (obj.type === "error") console.error("\nError:", obj.error);
      if (obj.type === "done") console.log("\n--- done ---");
    }
  }
  console.log("\nStream complete.");
})();
