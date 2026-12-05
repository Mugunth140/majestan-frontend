# Mobile app-style home page — design

Date: 2026-12-05 · Status: draft for approval (builder-checked)

## Intent

Make the Majestan Realty site feel like a phone app on phones, in the style of
the 99acres mobile web (reference: 99acres.com home on a 375–420px screen).
Work goes page by page; **this phase covers the home page plus the shared
phone shell** (top bar and bottom tab bar). Tablet and desktop stay exactly as
they are.

We borrow layout patterns only: search-first home, icon shortcut row, short
banner, swipeable card rails, bottom tab bar. No 99acres branding, colours,
icons or copy; everything uses Majestan's navy `#27427f`, amber accent, the
Lexend / Manrope fonts and the existing icon assets.

## Goals

- On a phone, the first screen shows: the brand, search, Buy/Rent shortcuts and
  the start of the property rails — not a banner that fills 60% of the screen.
- One tap to the main places from anywhere: Home, Search, Post Property,
  Shortlist, Menu (bottom tab bar).
- Shorter scroll: tighter sections, swipeable rails instead of tall cards.

## Non-goals

- Tablet (≥768px) and desktop layouts. Not a pixel changes there.
- Listing, detail, project and other pages' bodies (later phases).
- The contact model (Call / WhatsApp on cards) — decided in the listing phase.
- New content or copy; section headings stay as they are.

## Anti-goals (a failure even if it "works")

- Any visual change at ≥768px.
- SEO loss: the single H1, section headings, links and structured data must
  stay in the server HTML. No phone-only duplicate of the page content.
- Breaking the home page cache (no user-agent sniffing, no per-request
  rendering).
- Layout shift on load (tab bar, banner and search must reserve their space).

## Constraints

- Breakpoint: phone = below Tailwind `md` (768px). Use `max-md:` variants for
  restyles and `md:hidden` for phone-only elements. Existing classes use the
  `!` important suffix because of the legacy `public/assets/css/styles.css`;
  new phone rules must win over it the same way.
- Home is `src/app/page.tsx` → `components/site/home/home-page.tsx`
  (client component). Header is `components/site/layout/site-header.tsx`
  (fixed, publishes its height as `--site-header-h`).
- Hero ads come from the site backend `ads` table (`placement` is a MySQL
  enum) with specs in `majestan-backend/src/modules/ads/ad-placement-specs.ts`,
  mirrored for the editor in `crm/crm-frontend/src/lib/ads-link-presets.ts`.
- Site-backend migrations run on container start (as the photo-noindex one
  did). Deploy order: backend, then CRM frontend, then site frontend.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Restyle the existing home in place with phone-only Tailwind variants, plus a few phone-only pieces (`md:hidden`) | One DOM, same HTML for Google, desktop cannot regress. Reordering needs CSS `order`/flex. |
| B | Separate `MobileHome` tree, toggled by CSS | Full freedom, but ships the page content twice (heavier, duplicate headings) and every content change happens twice. |
| C | Detect phones on the server, send a different page | Kills caching of `/`; Google indexes the phone version. Dropped. |

Banner: **new short phone banner** (picked) vs keeping the 4:5 phone art.

## Design

### 1. Phone shell (site-wide on phones)

**Top bar** (replaces today's logo + "Menu" on phones): logo left,
"Post Property · FREE" pill right (links to `/post-property`). Height ~56px,
white, hairline border, stays fixed. The "Menu" button is removed on phones
only; the full-screen menu panel is kept and opened from the tab bar.

**Bottom tab bar** (new shared component, `md:hidden`):
`Home · Search · Post (FREE badge) · Shortlist · Menu`.
- Home → `/`. Search → opens the search sheet (§2.4). Post →
  `/post-property`. Shortlist → `/wishlist`, with the existing wishlist count
  badge (`useWishlistStore`). Menu → opens the existing mobile menu panel.
- Active tab highlighted in navy; icons from lucide, matching weight.
- Fixed bottom, respects `env(safe-area-inset-bottom)`, ~60px tall.
- Page gets bottom padding equal to the bar height so the footer isn't hidden.
- **Hidden** on pages that already own the bottom edge: property and project
  detail pages (their Enquire bar), admin and login/register. Detail pages
  hide it themselves (e.g. a context flag or a body class set by the page),
  not by URL matching, because `proxy.ts` rewrites friendly URLs.
- **Shown** on `/post-property` (the Post tab's own page, with Post active).
  If a later wizard step has its own fixed footer, that step hides the bar.
- The floating chat button moves up to sit above the tab bar.

My call: shell goes site-wide in this phase (not home only), so navigation
isn't different from page to page; detail pages are excluded as above.

### 2. Home page on phones, top to bottom

1. **Shortcut icon row** — horizontally swipeable: Buy · Rent · Projects ·
   Plots · Villas · Commercial. Icon in a soft navy tile, label under it.
   Buy/Rent go to the current city's for-sale / for-rent hubs; Plots, Villas
   and Commercial to the current city's for-sale listings; Projects to
   `/projects`. (My call: no "Services" tile, since there is no services
   index page; services stay in the menu. Rent commercial is reached via Rent.)
   Covers the whole phone range 0–767px; today's category strip
   (`sm:hidden md:flex`, so absent at 640–767px) is hidden below 768px and
   unchanged from 768px up.
   **Order:** shortcut row → banner → search is achieved with CSS `order`
   inside the hero section only. Nothing outside the hero moves; all rails
   keep today's DOM order.
2. **Short banner carousel** — 2:1, rounded corners, inset 16px, dots
   below. Uses the new `hero_mobile` ads (§3). If none are active, it falls
   back to today's `hero` phone images **at their own 4:5 ratio, uncropped**
   (their headline is baked into the artwork), and the search bar then sits
   below the banner with no overlap, as today. The ads are server props, so
   the slot's ratio is known at render: no layout shift either way. The short
   look appears once staff upload 2:1 creatives.
3. **Search bar** — overlaps the 2:1 banner's bottom edge by ~24px, white,
   shadowed, magnifier left. Placeholder rotates through example searches
   for the current city (e.g. "3 BHK in Saravanampatti", "Plots in
   Kalapatti"), built from existing locality / unit-type filter data.
   Tapping opens the search sheet.
4. **Search sheet** — full-screen overlay holding the existing `HomeSearch`
   (Buy/Rent toggle, property type, keyword with suggestions), autofocused,
   with a close arrow. Same results routing as today. On home it uses the
   page's `sublocations` / `unitTypes`; on other pages (opened from the tab
   bar) it fetches them on the client the first time it opens and caches them
   for the session. No fetch is added to the root layout, so page caching is
   untouched.
5. **Recent searches** — chips under the search bar (clock icon, up to 3,
   plus "All"). Saved to `localStorage` when a search is submitted (label +
   URL); hidden when empty. Rendered after hydration only.
6. **Content rails** — existing sections, same order and headings, with
   phone restyles:
   - Section vertical padding 96px → ~28px; heading ~22px, subtitle one line,
     "See all →" link right-aligned where a listing exists.
   - Handpicked / Featured Projects: small cards (~160px wide, 2.3 visible),
     image with price chip bottom-left and heart top-right, 2-line title,
     locality line. Swipe with scroll-snap.
   - Sale / Rent category cards: 140px-tall tiles instead of tall portrait
     cards.
   - Offers carousel: uses its existing phone image, same rounding as banner.
   - "How can we help": 2×2 compact grid, icon + title only (text hidden on
     phones); the decorative bottom illustration hidden on phones.
   - Localities, projects by status, blogs, reviews: same content, tighter
     spacing, horizontal rails where they're grids today.
7. **Footer** — kept, with bottom padding for the tab bar.

### 3. Short phone banner (backend + CRM)

- New ad placement **`hero_mobile`** ("Home banner — phones"): single image,
  ratio **2:1**, bounds 1080×540, no audiences.
- Site backend: add `HeroMobile = 'hero_mobile'` to `AdPlacement`, a
  migration that extends the `ads.placement` enum, and the spec entry.
  Public feed already filters by placement.
- CRM editor: add the matching entry in `ads-link-presets.ts`.
- Site: `getAdsBanners('hero_mobile')` on the home page; phones prefer it,
  fall back to `hero` phone images.
- Staff need to upload 2:1 creatives for the banner to look as designed.

### 4. Testing

- Visual checks at 360, 390 and 430px wide, plus 768px and 1280px to prove
  tablet/desktop are unchanged (compare screenshots before/after).
- Home HTML before/after: same H1, headings, links and JSON-LD.
- Unit tests: tab bar visibility per route, recent-search storage,
  banner fallback, new placement spec + migration.
- Lighthouse mobile: no CLS regression.

## Left to the builder

- Exact spacing, radii and type sizes within the above, matched to the
  existing Majestan styles.
- Component file names and where the shell components live.
- Rotation speed of the search placeholder.
- Whether rails use the existing Swiper or plain CSS scroll-snap
  (prefer scroll-snap for small cards).
