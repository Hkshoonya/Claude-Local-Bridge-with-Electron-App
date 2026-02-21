const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("bridge", {
  authAndStreamAgent: async ({ bridgePort, licenseJson, sigB64, prompt, model, allowedTools, onEvent }) => {
    const base = `http://127.0.0.1:${bridgePort}`;

    const authResp = await fetch(`${base}/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ licenseJson, sigB64 }),
    });

    const auth = await authResp.json().catch(() => ({}));
    if (!authResp.ok || !auth.ok) throw new Error(auth?.error || `Auth failed (${authResp.status})`);

    const resp = await fetch(`${base}/agent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${auth.token}`,
      },
      body: JSON.stringify({ prompt, model }),
    });

    if (!resp.ok) throw new Error(`Bridge /agent error ${resp.status}: ${await resp.text()}`);

    const reader = resp.body.getReader();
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
        onEvent(JSON.parse(line));
      }
    }

    return auth;
  }
});
