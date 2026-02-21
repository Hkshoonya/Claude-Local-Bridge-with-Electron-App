const out = document.getElementById("out");
const btn = document.getElementById("run");

function append(line) {
    out.textContent += line + "\n";
    out.scrollTop = out.scrollHeight;
}

window.claudeAgent.onEvent((msg) => {
    // Show a compact stream of events (useful for debugging)
    try {
        append(JSON.stringify(msg));
    } catch {
        append(String(msg));
    }
});

btn.addEventListener("click", async () => {
    out.textContent = "";
    const prompt = document.getElementById("prompt").value;
    const model = document.getElementById("model").value;
    const tools = document.getElementById("tools").value
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);

    append("Running...\n");

    const res = await window.claudeAgent.run({
        prompt,
        model,
        allowedTools: tools,
        settingSources: ["project"],
        permissionMode: "prompt"
    });

    append("\n=== FINAL ===");
    if (res.ok) append(res.text || "(no text captured)");
    else append("ERROR: " + res.error);
});
