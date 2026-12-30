// Steam Claim - default settings (chosen 30 Dec 2026)
export const DEFAULTS = {
  mode: "notify", // "notify" | "ask" | "auto"
  checkIntervalHours: 6,
  checkOnStartup: true,
  priceFloor: 4.99, // previous price must be at least this (user currency)
  priceCeiling: 0, // 0 = no ceiling
  minRatingPercent: 70,
  minReviewCount: 50,
  minMetacritic: 0,
  releaseYearMin: 0,
  releaseYearMax: 0,
  excludeEarlyAccess: false,
  allowedTypes: ["game"], // game, dlc, demo, software, soundtrack
  genreInclude: [],
  genreExclude: [],
  tagInclude: [],
  tagExclude: [],
  excludeMature: false,
  excludeAiContent: false,
  requireSingleplayer: false,
  requireMultiplayer: false,
  requireCoop: false,
  requireController: false,
  requireDeckVerified: false,
  requiredLanguage: "",
  requiredPlatform: "", // windows | mac | linux
  blocklistAppIds: [],
  blocklistPublishers: [],
  maxClaimsPerDay: 20,
  wishlistOverride: true,
  notifyOnClaim: true,
  weeklySummary: true,
  theme: "dark",
  accent: "#de7d26",
  paused: false,
  developerMode: false,
  countryCode: "gb"
};

export const PRESETS = {
  strict: { priceFloor: 9.99, minRatingPercent: 80, minReviewCount: 500, mode: "ask" },
  balanced: { priceFloor: 4.99, minRatingPercent: 70, minReviewCount: 50, mode: "notify" },
  everything: { priceFloor: 0, minRatingPercent: 0, minReviewCount: 0, mode: "auto", allowedTypes: ["game", "dlc", "demo", "software", "soundtrack"] }
};

export async function loadSettings() {
  const stored = await chrome.storage.local.get("settings");
  return { ...DEFAULTS, ...(stored.settings || {}) };
}

export async function saveSettings(settings) {
  await chrome.storage.local.set({ settings });
}
