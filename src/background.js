// Steam Claim by Legit Source - background service worker
// Discovery: CheapShark. Verification/filters: Steam store API.
// Claim: POST to Steam store riding the signed-in session cookie.
import { loadSettings, DEFAULTS } from "./settings.js";

const CHEAPSHARK = "https://www.cheapshark.com/api/1.0";
const STEAM = "https://store.steampowered.com";
const UA_NOTE = "SteamClaim/0.1 (Legit Source)";

export async function logEvent(message) {
  const { debugLog = [] } = await chrome.storage.local.get("debugLog");
  debugLog.push({ at: Date.now(), message });
  await chrome.storage.local.set({ debugLog: debugLog.slice(-200) });
  console.log("[SteamClaim]", message);
}

async function discoverCandidates(cc) {
  // Primary: Steam store search, specials at maxprice=free (100% off).
  const url = `${STEAM}/search/results/?query&start=0&count=100&specials=1&maxprice=free&json=1&cc=${cc}&l=en`;
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`Steam search ${res.status}`);
  const json = await res.json();
  const items = json.items || [];
  const candidates = [];
  for (const item of items) {
    const m = /\/apps\/(\d+)\//.exec(item.logo || "");
    if (!m) continue;
    candidates.push({ appId: Number(m[1]), title: item.name, thumb: item.logo, ratingPercent: 0, ratingCount: 0 });
  }
  // Enrich with review summary for rating filters.
  for (const c of candidates) {
    try {
      const r = await fetch(`${STEAM}/appreviews/${c.appId}?json=1&language=all&purchase_type=all&num_per_page=0`);
      if (r.ok) {
        const j = await r.json();
        const q = j.query_summary || {};
        c.ratingCount = q.total_reviews || 0;
        c.ratingPercent = c.ratingCount ? Math.round((q.total_positive / c.ratingCount) * 100) : 0;
      }
    } catch (e) { /* rating stays 0 */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  return candidates;
}

async function appDetails(appId, cc) {
  const url = `${STEAM}/api/appdetails?appids=${appId}&cc=${cc}&l=en`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = await res.json();
  const entry = json[String(appId)];
  return entry && entry.success ? entry.data : null;
}

function evaluate(candidate, data, s) {
  const reasons = [];
  if (!data) return { pass: false, reasons: ["No store data"] };
  const po = data.price_overview || {};
  const prevPrice = (po.initial || 0) / 100;
  // Steam quirk: 100%-off items can report final == initial with
  // discount_percent 100 and final_formatted "Free". Trust those fields.
  const isFreeNow = po.discount_percent === 100 || po.final === 0 || /free/i.test(po.final_formatted || "");
  const alwaysFree = data.is_free && !po.initial;
  if (alwaysFree && s.priceFloor > 0) reasons.push("Always free (no previous price)");
  if (!isFreeNow) reasons.push(`Not free now (${po.final_formatted || (po.final || 0) / 100})`);
  if (prevPrice < s.priceFloor) reasons.push(`Previous price ${prevPrice} below floor ${s.priceFloor}`);
  if (s.priceCeiling && prevPrice > s.priceCeiling) reasons.push("Above price ceiling");
  if (!s.allowedTypes.includes(data.type)) reasons.push(`Type ${data.type} not allowed`);
  if (candidate.ratingPercent < s.minRatingPercent) reasons.push(`Rating ${candidate.ratingPercent}% below ${s.minRatingPercent}%`);
  if (candidate.ratingCount < s.minReviewCount) reasons.push("Too few reviews");
  if (s.minMetacritic && (data.metacritic?.score || 0) < s.minMetacritic) reasons.push("Metacritic too low");
  const genres = (data.genres || []).map((g) => g.description.toLowerCase());
  if (s.genreInclude.length && !s.genreInclude.some((g) => genres.includes(g.toLowerCase()))) reasons.push("Genre not in include list");
  if (s.genreExclude.some((g) => genres.includes(g.toLowerCase()))) reasons.push("Excluded genre");
  if (s.excludeEarlyAccess && genres.includes("early access")) reasons.push("Early access");
  const cats = (data.categories || []).map((c) => c.description.toLowerCase());
  if (s.requireSingleplayer && !cats.includes("single-player")) reasons.push("No singleplayer");
  if (s.requireMultiplayer && !cats.some((c) => c.includes("multi-player"))) reasons.push("No multiplayer");
  if (s.requireCoop && !cats.some((c) => c.includes("co-op"))) reasons.push("No co-op");
  if (s.requireController && !cats.some((c) => c.includes("controller"))) reasons.push("No controller support");
  if (s.requiredPlatform && !data.platforms?.[s.requiredPlatform]) reasons.push(`No ${s.requiredPlatform} support`);
  if (s.blocklistAppIds.includes(candidate.appId)) reasons.push("Blocklisted");
  const publishers = (data.publishers || []).map((p) => p.toLowerCase());
  if (s.blocklistPublishers.some((p) => publishers.includes(p.toLowerCase()))) reasons.push("Blocklisted publisher");
  const tags = [...genres, ...cats];
  if (s.tagInclude.length && !s.tagInclude.some((t) => tags.includes(t.toLowerCase()))) reasons.push("Tag not in include list");
  if (s.tagExclude.some((t) => tags.includes(t.toLowerCase()))) reasons.push("Excluded tag");
  const descriptors = data.content_descriptors?.ids || [];
  if (s.excludeMature && descriptors.some((d) => [1, 3, 4].includes(d))) reasons.push("Mature content");
  if (s.excludeAi && /ai generated|generative ai/i.test(data.detailed_description || "")) reasons.push("AI-generated content disclosure");
  if (s.requireDeckVerified && !cats.some((c) => c.includes("steam deck"))) reasons.push("Not Steam Deck verified");
  const year = parseInt((data.release_date?.date || "").slice(-4), 10);
  if (s.releaseYearMin && year && year < s.releaseYearMin) reasons.push("Too old");
  if (s.releaseYearMax && year && year > s.releaseYearMax) reasons.push("Too new");
  const freeSub = (data.package_groups || []).flatMap((g) => g.subs || []).find((sub) => sub.is_free_license);
  return {
    packageId: freeSub ? freeSub.packageid : null,
    pass: reasons.length === 0,
    reasons,
    prevPrice,
    currency: po.currency || "",
    headerImage: data.header_image,
    genres
  };
}

async function getSessionId() {
  const cookie = await chrome.cookies.get({ url: STEAM, name: "sessionid" });
  return cookie?.value || null;
}

async function checkSteamLogin() {
  const cookies = await chrome.cookies.getAll({ domain: "steampowered.com" });
  const names = [...new Set(cookies.map((c) => c.name))];
  await logEvent(`Steam cookies present: ${names.join(", ") || "none"}`);
  try {
    const res = await fetch(`${STEAM}/dynamicstore/userdata/?_=${Date.now()}`, { credentials: "include", cache: "no-store" });
    const text = await res.text();
    let owned = null;
    let wishlist = []; try { const j = JSON.parse(text); owned = j.rgOwnedApps; wishlist = j.rgWishlist || []; } catch (e) {}
    await logEvent(`Login check: HTTP ${res.status}, owned apps list: ${Array.isArray(owned) ? owned.length + " apps" : "not returned (logged out?)"}`);
    return { loggedIn: Array.isArray(owned), ownedApps: owned || [], wishlist };
  } catch (e) {
    await logEvent(`Login check failed: ${e.message}`);
    return { loggedIn: false, ownedApps: [], wishlist: [] };
  }
}

async function claimGame(appId, packageId) {
  await logEvent(`Claim started for app ${appId} package ${packageId || "unknown"}`);
  const sessionId = await getSessionId();
  if (!sessionId) { await logEvent("Claim aborted: no Steam session cookie (not signed in?)"); return { ok: false, error: "Not signed in to Steam in this browser" }; }
  const login = await checkSteamLogin();
  if (!login.loggedIn) { await logEvent("Claim aborted: Steam says not logged in. Sign in at store.steampowered.com in this browser, then retry."); return { ok: false, error: "Not logged in to Steam" }; }
  if (login.ownedApps.includes(appId)) { await logEvent("Already owned according to Steam userdata."); return { ok: true, alreadyOwned: true }; }
  await logEvent("Logged in confirmed. Claiming via Steam store tab (same-origin, so session cookies are accepted)...");
  // Extension-origin fetches lose Steam's SameSite cookies on the checkout
  // redirect. Running the POST inside a store.steampowered.com tab makes it
  // same-origin, exactly like clicking the button on the page.
  let tab = (await chrome.tabs.query({ url: "https://store.steampowered.com/*" }))[0];
  let createdTab = false;
  if (!tab) {
    tab = await chrome.tabs.create({ url: `${STEAM}/`, active: false });
    createdTab = true;
    await logEvent("Opened a background Steam store tab for claiming.");
    await new Promise((r) => setTimeout(r, 4000));
  }
  try {
    // Navigate the tab to the app page first if it is not already there,
    // so Steam's own addToCart() function is available in page context.
    const appUrl = `${STEAM}/app/${appId}/`;
    if (!tab.url || !tab.url.includes(`/app/${appId}`)) {
      await logEvent(`Navigating claim tab to ${appUrl}`);
      await chrome.tabs.update(tab.id, { url: appUrl });
      await new Promise((r) => setTimeout(r, 5000));
    }
    await logEvent(`Using tab ${tab.id}, calling Steam's own addToCart(${packageId}) in page context...`);
    const injection = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: "MAIN",
      func: (subid) => {
        if (typeof window.addToCart !== "function") return { error: "addToCart not found on page" };
        window.addToCart(subid);
        return { ok: true };
      },
      args: [packageId]
    });
    const result = injection?.[0]?.result;
    if (result?.error) throw new Error(result.error);
    await logEvent("addToCart called, waiting for Steam to process...");
    let ownedNow = false;
    for (let attempt = 1; attempt <= 4 && !ownedNow; attempt++) {
      await new Promise((r) => setTimeout(r, 4000));
      const after = await checkSteamLogin();
      ownedNow = after.ownedApps.includes(appId);
      await logEvent(`Ownership verify attempt ${attempt}: ${ownedNow ? "owned" : "not yet"}`);
    }
    await logEvent(ownedNow ? "Verified: app now in owned list. Claim succeeded." : "addToCart ran but app not in owned list yet. Check the Steam tab - it may be sitting in the cart awaiting checkout confirmation.");
    return { ok: ownedNow, unverified: !ownedNow };
  } catch (e) {
    await logEvent(`Claim via tab failed: ${e.message}`);
    return { ok: false, error: String(e) };
  } finally {
    if (createdTab) chrome.tabs.remove(tab.id).catch(() => {});
  }
}

async function getState() {
  const stored = await chrome.storage.local.get(["history", "pending", "lastCheck"]);
  return { history: stored.history || [], pending: stored.pending || [], lastCheck: stored.lastCheck || null };
}

export async function runCheck() {
  const s = await loadSettings();
  if (s.paused) return { skipped: "paused" };
  const state = await getState();
  const claimedIds = new Set(state.history.map((h) => h.appId));
  const today = new Date().toDateString();
  const claimedToday = state.history.filter((h) => new Date(h.at).toDateString() === today).length;

  await logEvent(`Check started (mode=${s.mode}, floor=${s.priceFloor}, rating>=${s.minRatingPercent}%)`);
  const login = await checkSteamLogin();
  const ownedSet = new Set(login.ownedApps);
  const candidates = await discoverCandidates(s.countryCode);
  await logEvent(`Discovery found ${candidates.length} candidate(s): ${candidates.map(c=>c.title).join(", ") || "none"}`);
  const results = [];
  for (const c of candidates) {
    if (claimedIds.has(c.appId)) continue;
    const data = await appDetails(c.appId, s.countryCode);
    let verdict = ownedSet.has(c.appId)
      ? { pass: false, reasons: ["Already owned"], prevPrice: 0, currency: "", alreadyOwned: true }
      : evaluate(c, data, s);
    if (!verdict.pass && !verdict.alreadyOwned && s.wishlistOverride && (login.wishlist || []).includes(c.appId)) {
      verdict = { ...verdict, pass: true, reasons: ["Wishlist override"] };
    }
    results.push({ ...c, ...verdict, checkedAt: Date.now() });
    await logEvent(`${c.title}: ${verdict.pass ? "PASS" : "SKIP - " + verdict.reasons.join("; ")}`);
    await new Promise((r) => setTimeout(r, 350)); // be polite to Steam API
  }

  const passing = results.filter((r) => r.pass);
  let claimedNow = [];
  if (s.mode === "auto") {
    for (const game of passing) {
      if (claimedToday + claimedNow.length >= s.maxClaimsPerDay) break;
      const res = await claimGame(game.appId, game.packageId);
      if (res.ok) claimedNow.push(game);
      await new Promise((r) => setTimeout(r, 2000)); // throttle claims
    }
  }

  const history = [...state.history, ...claimedNow.map((g) => ({ appId: g.appId, title: g.title, prevPrice: g.prevPrice, currency: g.currency, at: Date.now() }))];
  const pending = s.mode === "auto" ? [] : passing;
  await chrome.storage.local.set({ history, pending, lastResults: results, lastCheck: Date.now(), lastError: null });

  await chrome.action.setBadgeText({ text: pending.length ? String(pending.length) : "" });
  await chrome.action.setBadgeBackgroundColor({ color: "#de7d26" });

  if (s.notifyOnClaim && claimedNow.length) {
    chrome.notifications.create({
      type: "basic", iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: "Steam Claim",
      message: `Claimed ${claimedNow.length} game(s): ${claimedNow.map((g) => g.title).join(", ")}`
    });
  } else if (s.mode !== "auto" && passing.length) {
    chrome.notifications.create({
      type: "basic", iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: "Steam Claim",
      message: `${passing.length} free game(s) passed your filters. Click the extension to claim.`
    });
  }
  return { candidates: candidates.length, passing: passing.length, claimed: claimedNow.length };
}

chrome.runtime.onInstalled.addListener(async () => {
  const s = await loadSettings();
  await chrome.storage.local.set({ settings: { ...DEFAULTS, ...s } });
  chrome.alarms.create("check", { periodInMinutes: (s.checkIntervalHours || 6) * 60 });
  runCheck().catch(console.error);
});

chrome.runtime.onStartup.addListener(async () => {
  const s = await loadSettings();
  if (s.checkOnStartup) runCheck().catch(console.error);
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "check") runCheck().catch(console.error);
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "runCheck") {
    runCheck().then(sendResponse).catch((e) => sendResponse({ error: String(e) }));
    return true;
  }
  if (msg.type === "claim") {
    claimGame(msg.appId, msg.packageId).then(async (res) => {
      if (res.ok) {
        const state = await getState();
        const game = state.pending.find((p) => p.appId === msg.appId) || { appId: msg.appId, title: msg.title || "" };
        await chrome.storage.local.set({
          history: [...state.history, { appId: game.appId, title: game.title, prevPrice: game.prevPrice, currency: game.currency, at: Date.now() }],
          pending: state.pending.filter((p) => p.appId !== msg.appId)
        });
      }
      sendResponse(res);
    });
    return true;
  }
});
