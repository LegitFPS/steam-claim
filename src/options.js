import { DEFAULTS, PRESETS, loadSettings, saveSettings } from "./settings.js";
const $ = (id) => document.getElementById(id);
const NUM = ["checkIntervalHours","maxClaimsPerDay","priceFloor","priceCeiling","minRatingPercent","minReviewCount","minMetacritic","releaseYearMin","releaseYearMax"];
const BOOL = ["checkOnStartup","wishlistOverride","notifyOnClaim","weeklySummary","paused","excludeEarlyAccess","excludeMature","excludeAiContent","requireSingleplayer","requireMultiplayer","requireCoop","requireController","requireDeckVerified","developerMode"];
const TEXT = ["mode","countryCode","requiredPlatform","requiredLanguage"];
const LIST = ["genreInclude","genreExclude","tagInclude","tagExclude","blocklistPublishers"];

async function fill() {
  const s = await loadSettings();
  for (const k of NUM) $(k).value = s[k];
  for (const k of BOOL) $(k).checked = !!s[k];
  for (const k of TEXT) $(k).value = s[k];
  for (const k of LIST) $(k).value = (s[k] || []).join(", ");
  $("blocklistAppIds").value = (s.blocklistAppIds || []).join(", ");
  document.querySelectorAll("#types input").forEach((cb) => cb.checked = s.allowedTypes.includes(cb.value));
}

$("save").onclick = async () => {
  const s = { ...DEFAULTS, ...(await loadSettings()) };
  for (const k of NUM) s[k] = Number($(k).value);
  for (const k of BOOL) s[k] = $(k).checked;
  for (const k of TEXT) s[k] = $(k).value;
  for (const k of LIST) s[k] = $(k).value.split(",").map((x) => x.trim()).filter(Boolean);
  s.blocklistAppIds = $("blocklistAppIds").value.split(",").map((x) => Number(x.trim())).filter(Boolean);
  s.allowedTypes = [...document.querySelectorAll("#types input:checked")].map((cb) => cb.value);
  await saveSettings(s);
  chrome.alarms.create("check", { periodInMinutes: Math.max(1, s.checkIntervalHours) * 60 });
  $("saved").textContent = "Saved ✓";
};

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.onclick = async () => {
    const s = { ...DEFAULTS, ...(await loadSettings()), ...PRESETS[btn.dataset.preset] };
    await saveSettings(s);
    fill();
    $("saved").textContent = `Preset applied: ${btn.dataset.preset}`;
  };
});

fill();

async function renderLog() {
  const { debugLog = [] } = await chrome.storage.local.get("debugLog");
  $("devlog").value = debugLog.map((e) => `[${new Date(e.at).toLocaleTimeString()}] ${e.message}`).join("\n") || "(log empty)";
  $("devlog").scrollTop = $("devlog").scrollHeight;
}
$("developerMode").addEventListener("change", (e) => {
  $("devlog-wrap").style.display = e.target.checked ? "block" : "none";
  if (e.target.checked) renderLog();
});
$("refresh-log").onclick = renderLog;
$("clear-log").onclick = async () => { await chrome.storage.local.set({ debugLog: [] }); renderLog(); };
$("copy-log").onclick = () => navigator.clipboard.writeText($("devlog").value);
chrome.storage.onChanged.addListener((changes) => { if (changes.debugLog) renderLog(); });
setTimeout(() => { if ($("developerMode").checked) { $("devlog-wrap").style.display = "block"; renderLog(); } }, 300);

$("export").onclick = async () => { $("backup").value = JSON.stringify(await loadSettings(), null, 2); };
$("import").onclick = async () => {
  try { const s = { ...DEFAULTS, ...JSON.parse($("backup").value) }; await saveSettings(s); fill(s); $("saved").textContent = "Imported ✓"; }
  catch (e) { $("saved").textContent = "Import failed: invalid JSON"; }
};
$("reset").onclick = async () => { const s = { ...DEFAULTS, ...PRESETS.balanced }; await saveSettings(s); fill(s); $("saved").textContent = "Reset to Balanced ✓"; };
