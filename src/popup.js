const $ = (id) => document.getElementById(id);
const money = (v, c) => v == null ? "" : `${c || ""} ${Number(v).toFixed(2)}`;

async function render() {
  const { pending = [], history = [], lastResults = [], lastCheck, settings, lastError, debugLog = [] } =
    await chrome.storage.local.get(["pending", "history", "lastResults", "lastCheck", "settings", "lastError", "debugLog"]);
  $("status").textContent = lastCheck
    ? `Last check ${new Date(lastCheck).toLocaleString()} · Mode: ${settings?.mode || "notify"}${settings?.paused ? " · PAUSED" : ""}${lastError ? " · Error: " + lastError : ""}`
    : "No check yet. Hit Check now.";
  $("pause").textContent = settings?.paused ? "Resume" : "Pause";
  if (settings?.developerMode && debugLog.length) $("status").textContent += `\n▸ ${debugLog[debugLog.length-1].message}`;

  $("pending").innerHTML = pending.length ? "" : '<p class="muted">Nothing waiting.</p>';
  for (const g of pending) {
    const div = document.createElement("div");
    div.className = "card game";
    div.innerHTML = `<img src="${g.headerImage || g.thumb || ""}" alt="">
      <div class="grow"><strong>${g.title}</strong><br>
      <span class="muted">Was ${money(g.prevPrice, g.currency)} · ${g.ratingPercent}% positive</span></div>`;
    const btn = document.createElement("button");
    btn.textContent = "Claim";
    btn.onclick = async () => {
      btn.disabled = true; btn.textContent = "Claiming…";
      const res = await chrome.runtime.sendMessage({ type: "claim", appId: g.appId, packageId: g.packageId, title: g.title });
      btn.textContent = res?.ok ? "Claimed ✓" : "Failed";
      if (res?.ok) setTimeout(render, 600);
    };
    div.appendChild(btn);
    $("pending").appendChild(div);
  }

  $("results").innerHTML = lastResults.length ? "" : '<p class="muted">No results yet.</p>';
  for (const g of lastResults.slice(0, 20)) {
    const div = document.createElement("div");
    div.className = "card";
    div.innerHTML = `<strong>${g.title}</strong> — ${g.pass ? '<span class="pass">PASS</span>' : '<span class="fail">SKIPPED</span>'}
      <br><span class="muted">${g.pass ? `Was ${money(g.prevPrice, g.currency)}` : g.reasons.join("; ")}</span>`;
    $("results").appendChild(div);
  }

  const total = history.reduce((sum, h) => sum + (h.prevPrice || 0), 0);
  $("history").innerHTML = history.length
    ? `<p class="muted">${history.length} game(s) claimed · previous value ${total.toFixed(2)}</p>` +
      history.slice(-10).reverse().map((h) => `<div class="card"><strong>${h.title}</strong><br><span class="muted">${new Date(h.at).toLocaleDateString()} · was ${money(h.prevPrice, h.currency)}</span></div>`).join("")
    : '<p class="muted">Nothing claimed yet.</p>';
}

$("check").onclick = async () => {
  $("check").disabled = true; $("check").textContent = "Checking…";
  const res = await chrome.runtime.sendMessage({ type: "runCheck" });
  if (res?.error) await chrome.storage.local.set({ lastError: res.error });
  $("check").disabled = false; $("check").textContent = "Check now";
  render();
};
$("pause").onclick = async () => {
  const { settings = {} } = await chrome.storage.local.get("settings");
  settings.paused = !settings.paused;
  await chrome.storage.local.set({ settings });
  render();
};
$("options").onclick = () => chrome.runtime.openOptionsPage();
render();
