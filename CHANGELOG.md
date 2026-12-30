# Changelog

## v0.3.0 - 2026-12-30
- Wishlist override: wishlisted games bypass filters
- Tag include/exclude, mature-content, AI-disclosure and Steam Deck filters wired up
- Import/export settings and Reset to Balanced defaults
- Full icon set (16/32/48/128)

## v0.2.2 - 2026-12-30
- Claim flow verified end-to-end against a real Steam account
- Cache-busted ownership checks with polling verification

## v0.2.1 - 2026-12-30
- Claim via Steam's own `addToCart(packageId)` in page context
  (the old `addfreelicense` endpoint is obsolete; free promos go through cart)

## v0.1.7 - 2026-12-30
- Already-owned filtering during checks via `dynamicstore/userdata`

## v0.1.5 - 2026-12-30
- Steam login verification before claiming, honest success detection

## v0.1.3 - 2026-12-30
- Developer mode with live activity log in settings

## v0.1.2 - 2026-12-30
- Fixed Steam 100%-off price reporting quirk

## v0.1.1 - 2026-12-30
- Discovery via Steam store search (CheapShark is Cloudflare-blocked)

## v0.1.0 - 2026-12-30
- Initial scaffold: discovery, filters, popup, settings, CS2 theme
