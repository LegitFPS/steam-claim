# Steam Free Game Claimer — Project Sketch

Date: 30 Dec 2026
Status: Idea approved by Mike 30 Dec 2026. Build starts when he is back on PC.

## Mike's decisions (30 Dec 2026)

- Name: **Steam Claim**, author/publisher: **Legit Source**
- Features: **all of them** — maximum customisation (items 1-46 v1;
  47-48 v2 candidates)
- Defaults: Unc chooses sensible defaults
- Testing: Steam account signed in on PC when back
- Publishing: happy to pay Chrome Web Store $5 after testing
- Theme: **Counter-Strike 2** colour/overall theme (dark slate, orange
  accents, angular HUD panels — same family as his Homepage dashboard)

## The idea in one line

A free Chrome/Brave (Chromium) extension that finds Steam games that are
temporarily 100% off (free to keep), filters them hard so only games worth
having get through, and claims them using the Steam session already signed
in to the browser. No password handling, no account, no server, no tracking.

## Why it can stand out

- Free Game Claimer (spin311) already auto-claims across Steam/Epic/GOG/etc.
  and has a minimum review-score filter. It launched Dec 2026 and grew fast.
- Nobody does the **previous-price floor** well: "only claim if it used to
  cost at least £X" kills always-free shovelware, demos and asset flips.
- Steam-only focus + deep filters + notify-only mode = the
  "quality over quantity" option.

## How it would work (data flow)

1. **Discovery** — CheapShark API (free, no key, CORS enabled):
   `GET https://www.cheapshark.com/api/1.0/deals?storeID=1&upperPrice=0`
   Returns Steam deals at $0 with normalPrice, Steam AppID, rating %.
   Needs a descriptive User-Agent. Prices USD, cached, can lag.
2. **Verification + filters** — Steam store API per candidate:
   `GET https://store.steampowered.com/api/appdetails?appids=<id>&cc=<country>`
   `price_overview.initial` = base price before discount = the "previous
   price" for a 100%-off game, in the user's own currency.
   Always-free games: `is_free: true`, no price_overview -> excluded.
   Also gives genres, categories, release date, Metacritic, type (game/DLC).
3. **Rating** — Steam appreviews summary and/or CheapShark rating fields.
4. **Claim** — POST to Steam store add-license endpoint riding the existing
   logged-in session cookie (same pattern SteamDB extension uses).
   Throttle well under Steam's ~50 activations/hour cap.
   Notify-only mode: badge/notification, user clicks claim themselves.
5. **No backend for v1** — everything in the extension, settings in
   chrome.storage.local. Selling point: no server, no account, no tracking.

## Risks / honest caveats

- Steam Subscriber Agreement 4.C prohibits automated interaction. In
  practice free-package claiming has been tolerated for years (SteamDB
  extension), but users must be told, and notify-only mode offered.
- CheapShark and Steam appdetails are unofficial; either could change.
  Mitigation: verification step before claiming; fail safe (notify, don't claim).
- Chrome Web Store review: an extension touching Steam sessions will get
  scrutiny. Open source, minimal permissions, clear privacy policy help.
- Region locks / age gates / DLC-requires-base-game: handle gracefully,
  skip and log rather than error-spam.

## What I need from Mike

1. **A name** for the extension (check Chrome Web Store + domain-ish
   availability). Ideas to react to: LootFilter, FreeToKeep, Claimworthy,
   PriceDrop Claim, Keepers.
2. **Decisions on the feature/filter list** (numbered below) — pick numbers,
   same as the homelab list.
3. **Default settings** you think a new user should get out of the box
   (e.g. price floor £5? rating floor 70%? auto-claim or notify first?).
4. **A Steam account to test with** — ideally not your main library if you
   want a clean test, but main is fine; claiming free games is harmless.
   You stay signed in to Steam in Brave/Chrome; I never see the password.
5. **Chrome Web Store developer account** ($5 one-time) when we get to
   publishing. Brave installs from the Chrome Web Store too.
6. **GitHub account** if we go open source (recommended for trust).
   Optional for v1; we can build locally first.
7. **Icon/logo taste** — colours/style you like; I can generate options.
8. **Testing time on your PC** — load unpacked extension in Brave
   (brave://extensions -> Developer mode -> Load unpacked), click through,
   tell me what breaks. Step-by-steps will be provided.

## Build plan (when Mike says go)

1. Scaffold Manifest V3 extension: popup UI, options page, background
   service worker, alarms for periodic checks.
2. Discovery + verification pipeline (CheapShark -> appdetails -> filters).
3. Claim engine with throttling, queue, history log, already-owned check.
4. Filters UI (the big customisation list below).
5. Notify-only mode + notifications + badge count.
6. Test unpacked in Brave/Chrome against real freebies.
7. Polish: icon, store listing, privacy policy, README.
8. Publish to Chrome Web Store; Firefox port later if wanted.

## Feature / filter list — pick by number

### Core claiming
1. Auto-claim mode (claims silently in background)
2. Notify-only mode (alerts you, you click claim)
3. Ask-first mode (popup list, tick which to claim)
4. Check interval setting (30 min / 1h / 6h / daily / on browser start)
5. Claim history log (what was claimed, when, previous price, rating)
6. Already-owned detection (skip games in library)
7. Wishlist priority (always claim wishlisted games, ignore filters)
8. Pause/snooze button

### Price filters
9. Previous-price floor (only claim if it cost at least £X before)
10. Previous-price ceiling (skip suspiciously expensive "games")
11. Minimum discount (100% only, or also 90%+ alerts)
12. Currency auto-detect from Steam account region

### Quality filters
13. Minimum Steam rating % (e.g. 70%+ positive)
14. Minimum review count (skip games with 3 reviews all positive)
15. Minimum Metacritic score
16. Release year range (no games older/newer than X)
17. Exclude early access
18. Exclude demos / prologues / DLC / soundtracks / software (type filter)

### Genre / tag filters
19. Genre include list (only these genres)
20. Genre exclude list (never these — e.g. music, visual novel)
21. Tag include list (e.g. co-op, roguelike, FPS)
22. Tag exclude list (e.g. anime, horror, VR-only)
23. Mature content filter (skip adult/NSFW tagged)
24. AI-generated content disclosure filter (skip games disclosing AI use)
25. Singleplayer / multiplayer / co-op requirement
26. Controller support requirement
27. Steam Deck verified requirement
28. Language requirement (must support English etc.)
29. Platform requirement (Windows/Mac/Linux)

### Library hygiene
30. Blocklist (never claim these specific games/publishers)
31. Publisher/developer blocklist
32. Max claims per day cap
33. "Library spam" guard: stricter filters if many claims recently

### Notifications / UI
34. Desktop notification on claim
35. Daily/weekly summary ("claimed 3 games worth £47 this week")
36. Badge count of pending freebies
37. Popup showing current free games with filter pass/fail reasons
38. "Why was this skipped?" explanation per game
39. Dark/light theme, accent colour
40. Stats page (total claimed, total previous value saved)

### Advanced
41. Multiple Steam accounts (claim on the signed-in one, warn if changed)
42. Import/export settings
43. Filter presets (Strict / Balanced / Claim Everything)
44. Per-genre price floors (e.g. FPS £10+, indie £2+)
45. Free-weekend detection (alert only — not free to keep)
46. DLC-for-owned-games only mode
47. Historical-low badge via IsThereAnyDeal (needs API key/proxy — v2)
48. Epic/GOG support (v2+, if Steam-only proves too narrow)
