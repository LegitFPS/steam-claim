# Steam Claim

By **Legit Source**. A free Chromium (Chrome/Brave/Edge) extension that finds
Steam games temporarily 100% off (free to keep), filters them so only games
worth having get through, and claims them using the Steam session already
signed in to your browser.

## Differentiator
Previous-price floor: only claim games that used to cost at least £X.
No always-free shovelware. Plus rating, genre/tag, type and many more filters.

## How it works
1. Discovery via CheapShark API (Steam deals at $0).
2. Verification via Steam store API (`price_overview.initial` = previous price).
3. Claim via Steam store using your existing session cookie. No passwords handled.
4. Settings/history stored locally. No server, no account, no tracking.

## Install (development)
1. Open `brave://extensions` (or `chrome://extensions`).
2. Enable Developer mode.
3. Load unpacked -> select this folder.
4. Sign in to Steam in the same browser.
5. Click the Steam Claim icon -> Check now.

## Notes
Not affiliated with Valve. Steam's Subscriber Agreement restricts automated
interaction; notify mode keeps you in control, auto-claim is opt-in at your own risk.

## Status
Claim flow verified end-to-end against a real Steam account (30 Dec 2026).
See [CHANGELOG.md](CHANGELOG.md) for release history.

## How claiming works
Steam Claim never asks for your password. It rides your existing signed-in
Steam session in the browser: discovery and filtering use Steam's public
store APIs, login/ownership are verified via `dynamicstore/userdata`, and
claiming calls Steam's own `addToCart()` on the game's store page, then
verifies the game landed in your owned list.
