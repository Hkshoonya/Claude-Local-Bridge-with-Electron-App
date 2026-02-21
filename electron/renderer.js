const out = document.getElementById("out");
const runBtn = document.getElementById("run");
const statusPill = document.getElementById("status");
const licensePill = document.getElementById("license");

function setStatus(s, state) {
  statusPill.textContent = s;
  statusPill.className = "pill status" + (state ? ` ${state}` : "");
}
function log(s) { out.textContent += s + "\n"; out.scrollTop = out.scrollHeight; }

function getCachedBundle() {
  const cached = localStorage.getItem("license_bundle_v1");
  return cached ? JSON.parse(cached) : null;
}

function promptPaste(msg) {
  const v = window.prompt(msg, "");
  if (!v || !v.trim()) throw new Error("Missing required license input.");
  return v.trim();
}

runBtn.addEventListener("click", async () => {
  out.textContent = "";
  setStatus("running...", "running");
  runBtn.disabled = true;

  const bridgePort = Number(document.getElementById("port").value || "7331");
  const model = document.getElementById("model").value.trim() || "claude-3-5-sonnet-20241022";
  const prompt = document.getElementById("prompt").value;

  let bundle = getCachedBundle();
  if (!bundle) {
    const licenseJson = promptPaste("Paste license.json contents (from your license dir):");
    const sigB64 = promptPaste("Paste license.sig.b64 contents (base64):");
    bundle = { licenseJson, sigB64 };
    localStorage.setItem("license_bundle_v1", JSON.stringify(bundle));
  }

  try {
    const auth = await window.bridge.authAndStreamAgent({
      bridgePort,
      licenseJson: bundle.licenseJson,
      sigB64: bundle.sigB64,
      prompt,
      model,
      onEvent: (evt) => {
        if (evt.type === "text" && evt.text) out.textContent += evt.text;
        if (evt.type === "event" && evt.msg) log(JSON.stringify(evt.msg));
        if (evt.type === "error") log("ERROR: " + evt.error);
        if (evt.type === "done") log("\nDONE");
        if (evt.type === "text" || evt.type === "done") out.scrollTop = out.scrollHeight;
      }
    });

    licensePill.textContent = `license: ${auth.license.license_id} exp ${auth.license.expires_at}`;
    if (auth.clockRollbackSuspicious) log("⚠️ Clock rollback detected (tolerated).");
    setStatus("idle", "");
  } catch (err) {
    setStatus("failed", "failed");
    log("FAIL: " + (err?.message || String(err)));
  } finally {
    runBtn.disabled = false;
  }
});
