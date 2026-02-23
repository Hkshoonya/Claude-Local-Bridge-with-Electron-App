#!/usr/bin/env node
/**
 * Call your deployed Claude Personal API from the command line.
 * Usage: node scripts/call-remote-api.js "Your prompt here"
 *
 * Env: CLOUDE_API_URL (default https://your-app.onrender.com), CLOUDE_API_KEY (if server uses SERVER_API_KEY)
 */
const apiUrl = process.env.CLOUDE_API_URL || process.env.CLAUDE_API_URL || "https://your-app.onrender.com";
const apiKey = process.env.CLOUDE_API_KEY || process.env.CLAUDE_API_KEY;
const prompt = process.argv.slice(2).join(" ") || "Say hello in one sentence.";

const headers = { "Content-Type": "application/json" };
if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

(async () => {
  try {
    const res = await fetch(`${apiUrl.replace(/\/$/, "")}/agent`, {
      method: "POST",
      headers,
      body: JSON.stringify({ prompt }),
    });
    if (!res.ok) {
      console.error("Error:", res.status, await res.text());
      process.exit(1);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      for (const line of decoder.decode(value).split("\n").filter(Boolean)) {
        try {
          const obj = JSON.parse(line);
          if (obj.type === "text" && obj.text) process.stdout.write(obj.text);
          if (obj.type === "error") {
            console.error("\nError:", obj.error);
            process.exit(1);
          }
        } catch (_) {}
      }
    }
    console.log("");
  } catch (err) {
    console.error("Request failed:", err.message);
    process.exit(1);
  }
})();
