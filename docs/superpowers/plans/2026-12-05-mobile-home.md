# Mobile App-Style Home Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Phones (<768px) get an app-style shell (top bar + bottom tab bar + search sheet) site-wide and an app-style home page; tablet/desktop unchanged.

**Architecture:** Restyle in place with `max-md:` / `md:hidden` Tailwind variants; a few phone-only components; one small zustand store connects the header menu, tab bar and search sheet. A new `hero_mobile` ad placement (site backend enum + spec, CRM editor entry) feeds a 2:1 phone banner.

**Tech Stack:** Next.js 16 App Router (read `node_modules/next/dist/docs/` before Next APIs), React 19, Tailwind v4, zustand, vitest (frontend + CRM frontend), NestJS + TypeORM + jest (site backend).

**Spec:** `site/majestan-frontend/docs/superpowers/specs/2026-12-05-mobile-home-design.md`

## Global Constraints

- Phone = below 768px. Use `max-md:` for restyles, `md:hidden` for phone-only nodes. **Nothing may change at ≥768px.**
- Margin/padding utilities need the `!` suffix (legacy unlayered `public/assets/css/styles.css` wins otherwise). `--spacing` is **3.5px** (body font 14px): `p-4!` = 14px.
- Colours: navy `#27427f`, amber accent (existing `POST_PROPERTY_BUTTON` style in `components/site/shared/brand-cta`). Fonts: Lexend headings, Manrope body (existing classes).
- No user-agent sniffing, no new root-layout data fetch, no `useSearchParams` in server-rendered trees (listing pages are ISR-cached).
- Home HTML must keep the single H1 (`SeoH1`), every section heading, link and JSON-LD.
- Gortex MCP first for code navigation/edits (`explore`, `read`, `search`, `change impact` before edits, `change detect` after), per repo CLAUDE.md.
- **Do not commit or push.** Each task ends with a checkpoint; the user commits on request.
- Deploy order: site backend → CRM frontend → site frontend.

## Review Focus

1. **Tablet 768–1023px:** header Menu button and mobile menu panel must still work there (the panel is `lg:hidden`, the new pill/tab bar are `md:hidden`). Test: Task 4 header test at 800px class assertions.
2. **Tab bar never covers content:** footer, listing pagination and chat button stay reachable; detail pages show their Enquire bar, not the tab bar. Test: Task 5 visibility tests + Task 9 screenshots.
3. **Empty/failed data:** no `hero_mobile` ads → 4:5 fallback uncropped; metadata fetch fails in the sheet → sheet still opens with free-text search. Tests: Task 6, Task 7.
4. **localStorage unavailable / corrupt** (Safari private mode, old JSON) → recent searches silently empty, search still navigates. Test: Task 6.
5. **Body scroll lock:** opening the search sheet or menu from the tab bar locks scroll and closing restores it; opening one closes the other. Test: Task 3 store test + Task 7.

---

### Task 1: `hero_mobile` ad placement (site backend)

**Files:**
- Modify: `site/majestan-backend/src/database/entities/ad.entity.ts` (enum `AdPlacement`)
- Create: `site/majestan-backend/src/database/migrations/1787100000000-AddHeroMobilePlacement.ts`
- Modify: `site/majestan-backend/src/database/data-source.ts` (register migration, same way as `1787000000000-NoindexPhotoSubpages`)
- Modify: `site/majestan-backend/src/modules/ads/ad-placement-specs.ts`
- Test: `site/majestan-backend/src/modules/ads/ad-placement-specs.spec.ts` (create), `.../migrations/1787100000000-AddHeroMobilePlacement.spec.ts` (create; copy the style of the NoindexPhotoSubpages spec)

**Interfaces:**
- Produces: `AdPlacement.HeroMobile = 'hero_mobile'`; public `GET /ads?placement=hero_mobile` returns `{ items, total }` like other placements.

- [ ] **Step 1: Failing tests**
  - `placementSpec(AdPlacement.HeroMobile)` → `{ desktop: { ratio: [2, 1], bounds: { width: 1080, height: 540 } }, audiences: [] }` and `mobile` undefined.
  - Migration `up` issues `ALTER TABLE \`ads\` MODIFY \`placement\` ENUM('hero','offers','mega_menu','listing_feed','announcement','popup','hero_mobile') NOT NULL DEFAULT 'hero'`; `down` first `DELETE FROM \`ads\` WHERE \`placement\` = 'hero_mobile'`, then restores the 6-value enum (template: `1784000000000-ExtendAdPlacements.ts`).
- [ ] **Step 2:** `npx jest src/modules/ads/ad-placement-specs.spec.ts src/database/migrations/1787100000000` → FAIL.
- [ ] **Step 3:** Add enum value, spec entry (comment: "Home banner on phones — one 2:1 image"), migration class `AddHeroMobilePlacement1787100000000`, register it.
- [ ] **Step 4:** Same jest command → PASS; then `npx jest src/modules/ads src/modules/admin/ads` → PASS; `npx tsc -p tsconfig.build.json --noEmit` clean.
- [ ] **Step 5:** Checkpoint (no commit).

### Task 2: CRM editor entry

**Files:**
- Modify: `crm/crm-frontend/src/lib/ads-link-presets.ts` (`ADS_PLACEMENTS`, insert right after `hero`)
- Test: `crm/crm-frontend/src/lib/ads-link-presets.test.ts`

- [ ] **Step 1: Failing test:** `getPlacement('hero_mobile')` → `value 'hero_mobile'`, `label 'Home banner — phones'`, `desktop: { label: 'Image', ratio: [2, 1], example: '1080×540' }`, `mobile` undefined, `audiences: []`, description `'Short banner at the top of the home page on phones. Without one, phones show the home hero's mobile image.'`
- [ ] **Step 2:** `npx vitest run src/lib/ads-link-presets.test.ts` → FAIL.
- [ ] **Step 3:** Add the entry.
- [ ] **Step 4:** Same command → PASS; `npx vitest run "src/app/(dashboard)/ads"` → PASS (AdForm must render a single image slot for it).
- [ ] **Step 5:** Checkpoint.

### Task 3: Phone shell store

**Files:**
- Create: `site/majestan-frontend/src/store/mobileShellStore.ts`
- Test: `site/majestan-frontend/src/store/mobileShellStore.test.ts`

**Interfaces (Produces):**
```ts
type MobileShellState = {
  menuOpen: boolean; searchOpen: boolean; tabBarHiders: number;
  openMenu(): void; closeMenu(): void; toggleMenu(): void;
  openSearch(): void; closeSearch(): void;
  hideTabBar(): () => void; // increments, returns release fn that decrements once
  searchFilters: { sublocations: Sublocation[]; unitTypes: UnitType[] } | null;
  setSearchFilters(f: { sublocations: Sublocation[]; unitTypes: UnitType[] }): void;
};
export const useMobileShell: UseBoundStore<StoreApi<MobileShellState>>;
```

- [ ] **Step 1: Failing tests:** `openSearch()` sets `searchOpen` and clears `menuOpen`; `openMenu()` clears `searchOpen`; `hideTabBar()` twice → `tabBarHiders === 2`; calling one release twice → `1` (idempotent release).
- [ ] **Step 2:** `npx vitest run src/store/mobileShellStore.test.ts` → FAIL.
- [ ] **Step 3:** Implement with `create` from zustand (same style as `src/store/wishlistStore.ts`).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Checkpoint.

### Task 4: Header on phones

**Files:**
- Modify: `site/majestan-frontend/src/components/site/layout/site-header.tsx` (`isMobileMenuOpen` state at :143 and its uses at :158–:680; Menu button ≈:565–:605)
- Test: `site/majestan-frontend/src/components/site/layout/site-header.test.tsx` (create)

**Interfaces:** Consumes `useMobileShell` (`menuOpen`, `openMenu`, `closeMenu`).

- [ ] **Step 1: Failing tests** (render `SiteHeader` with the providers its existing usages need):
  - The Menu toggle button has class `max-md:hidden!` (still present for tablets).
  - A link `Post Property` with `href="/post-property"` and class `md:hidden!` exists, containing text `FREE`.
  - `useMobileShell.getState().openMenu()` → the mobile menu panel (the `lg:hidden!` fixed panel) renders.
- [ ] **Step 2:** `npx vitest run src/components/site/layout/site-header.test.tsx` → FAIL.
- [ ] **Step 3:** Replace local `isMobileMenuOpen` / `setIsMobileMenuOpen` with the store (`closeMobileMenu` calls `closeMenu`); add `max-md:hidden!` to the Menu button; add the phone pill (reuse `POST_PROPERTY_BUTTON` + small `FREE` badge, height 34px).
- [ ] **Step 4:** PASS; existing header-related tests still pass (`npx vitest run src/components/site/layout`).
- [ ] **Step 5:** Checkpoint.

### Task 5: Bottom tab bar

**Files:**
- Create: `site/majestan-frontend/src/components/site/layout/mobile-tab-bar.tsx` (exports `MobileTabBar`, `useHideMobileTabBar`)
- Modify: `site/majestan-frontend/src/app/layout.tsx` (mount `<MobileTabBar />` next to `GlobalWhatsAppEnquiry`)
- Modify: `site/majestan-frontend/src/components/site/property/PropertyEnquiryActions.tsx`, `.../project/ProjectEnquiryActions.tsx` (call `useHideMobileTabBar()`)
- Modify: `site/majestan-frontend/src/components/site/enquiry/whatsapp-enquiry-popup.tsx` (`GlobalWhatsAppEnquiry` floating button: phone bottom offset `calc(var(--mobile-tabbar-h,0px) + 16px)`)
- Modify: `site/majestan-frontend/src/app/globals.css` (`--mobile-tabbar-h`)
- Test: `site/majestan-frontend/src/components/site/layout/mobile-tab-bar.test.tsx`

**Interfaces:**
- Produces: `MobileTabBar(): JSX.Element | null`; `useHideMobileTabBar(): void` (effect: `hideTabBar()` on mount, release on unmount).
- Consumes: `useMobileShell`, `useWishlistStore((s) => s.count)`, `usePathname()`.
- CSS contract: when the bar is visible it sets `document.documentElement.style.setProperty('--mobile-tabbar-h', '60px')` (else `0px`); `globals.css` adds `@media (max-width: 767px) { body { padding-bottom: calc(var(--mobile-tabbar-h, 0px) + env(safe-area-inset-bottom)) !important; } }`.

- [ ] **Step 1: Failing tests:**
  - Renders 5 items with accessible names `Home`, `Search`, `Post property`, `Shortlist`, `Menu`; root has class `md:hidden!`.
  - `Home` link `href="/"` has `aria-current="page"` when pathname is `/`; `Post property` is current on `/post-property`.
  - Clicking `Search` → `searchOpen === true`; clicking `Menu` → `menuOpen === true`.
  - Wishlist count 3 → badge text `3`; 0 → no badge.
  - Returns null for pathnames starting `/admin`, `/login`, `/register`.
  - Returns null while `tabBarHiders > 0` (render a component calling `useHideMobileTabBar()` alongside).
- [ ] **Step 2:** `npx vitest run src/components/site/layout/mobile-tab-bar.test.tsx` → FAIL.
- [ ] **Step 3:** Implement. Lucide icons `Home, Search, PlusSquare, Heart, Menu`; fixed bottom, white, hairline top border, 60px + safe-area, active item navy, inactive gray-500, `FREE` badge on Post (green like the existing header pill). Hook into the two EnquiryActions and the chat button offset.
- [ ] **Step 4:** PASS; `npx vitest run src/components/site/property src/components/site/project src/components/site/enquiry` → no new failures.
- [ ] **Step 5:** Checkpoint.

### Task 6: Recent searches + HomeSearch hook

**Files:**
- Create: `site/majestan-frontend/src/lib/recent-searches.ts`
- Modify: `site/majestan-frontend/src/components/site/home/home-search.tsx` (`onSubmit`, :199–:317)
- Test: `site/majestan-frontend/src/lib/recent-searches.test.ts`, extend `.../home/home-search.test.tsx`

**Interfaces (Produces):**
```ts
export type RecentSearch = { label: string; href: string };
export const RECENT_SEARCHES_KEY = "majestan:recent-searches";
export function readRecentSearches(): RecentSearch[];          // [] on missing/corrupt/unavailable storage
export function saveRecentSearch(entry: RecentSearch): void;   // dedupe by href, newest first, keep 6
export function recentSearchLabel(p: { listingType: "Sell" | "Rent"; propertyLabel?: string; locality?: string; keyword?: string; projects?: boolean }): string;
```
`recentSearchLabel` examples (test them exactly): `{Rent, locality "Peelamedu"}` → `"Rent in Peelamedu"`; `{Sell, propertyLabel "Villa", locality "Kalapatti"}` → `"Villa for sale in Kalapatti"`; `{Sell, keyword "3bhk"}` → `"\"3bhk\""`; `{projects, keyword "Avelon"}` → `"Projects: Avelon"`; `{Sell}` alone → `"Buy"`.

- [ ] **Step 1: Failing tests:** the label cases above; save→read round trip; dedupe; cap 6; `localStorage.getItem` throwing → `[]`; stored `"{bad"` → `[]`; `setItem` throwing → no throw. HomeSearch: submitting with locality only calls `saveRecentSearch` with the pushed href before `router.push`.
- [ ] **Step 2:** `npx vitest run src/lib/recent-searches.test.ts src/components/site/home/home-search.test.tsx` → FAIL.
- [ ] **Step 3:** Implement; in `onSubmit` replace each `router.push(x)` with a local `go(x)` that saves `{ label: recentSearchLabel(...), href: x }` then pushes. Also add optional prop `onNavigate?: () => void` (called in `go`, used by the sheet to close).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Checkpoint.

### Task 7: Search sheet

**Files:**
- Create: `site/majestan-frontend/src/components/site/layout/mobile-search-sheet.tsx` (exports `MobileSearchSheet`)
- Modify: `site/majestan-frontend/src/lib/api.ts` (add `getSearchFilters()`)
- Modify: `site/majestan-frontend/src/app/layout.tsx` (mount `<MobileSearchSheet />` beside the tab bar)
- Test: `site/majestan-frontend/src/components/site/layout/mobile-search-sheet.test.tsx`

**Interfaces:**
- Produces: `getSearchFilters(): Promise<{ sublocations: Sublocation[]; unitTypes: UnitType[] }>` — calls `/metadata/sublocations` and `/metadata/unittypes` in parallel; first verify their JSON shape matches `HomePageData["filters"]` (compare `metadata.service.ts` with `home.service.ts:57`); map if it differs. Module-level promise cache; on failure resolve `{ sublocations: [], unitTypes: [] }` and clear the cache.
- `MobileSearchSheet(): JSX.Element | null` — uses store `searchFilters` when set (HomePage sets them from `data.filters` in Task 8), otherwise calls `getSearchFilters()` on first open.

- [ ] **Step 1: Failing tests:** closed by default (nothing rendered); `openSearch()` → dialog `role="dialog"` named `Search properties` with `HomeSearch` inside and a `Close` button; with store filters set, no fetch happens; without, `getSearchFilters` called once across two opens; fetch rejection → sheet still shows the keyword input; `Escape` and `Close` call `closeSearch`; body scroll locked while open (reuse `useLockBodyScroll` from site-header's module or its source location).
- [ ] **Step 2:** `npx vitest run src/components/site/layout/mobile-search-sheet.test.tsx` → FAIL.
- [ ] **Step 3:** Implement: full-screen white overlay `md:hidden!`, top row back-arrow + title, `HomeSearch` below with `onNavigate={closeSearch}`, autofocus the keyword input.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Checkpoint.

### Task 8: Home page on phones

**Files:**
- Modify: `site/majestan-frontend/src/app/page.tsx` (fetch `getAdsBanners('hero_mobile')` alongside `hero`, same error handling; pass `phoneBanners`)
- Modify: `site/majestan-frontend/src/lib/ads.ts` (`AdPlacement` union += `'hero_mobile'`)
- Modify: `.../home/home-page.tsx` (prop `phoneBanners: AdHeroBanner[]`; set store `searchFilters` from `data.filters` on mount; section phone restyles)
- Modify: `.../home/hero-section.tsx` (phone layout), `.../home/hero-carousel.tsx` (prop `variant?: "default" | "phone-short"`)
- Create: `.../home/phone-shortcuts.tsx` (`PhoneShortcuts`), `.../home/phone-search-bar.tsx` (`PhoneSearchBar`), `.../home/recent-search-chips.tsx` (`RecentSearchChips`)
- Test: `.../home/hero-section.test.tsx` (create), extend `hero-carousel.test.tsx`

**Values:**
- Shortcuts (in order, labels exact): `Buy` → `/for-sale/{city}`, `Rent` → `/for-rent/{city}`, `Projects` → `/projects`, `Plots` → `/for-sale/plots/{city}`, `Villas` → `/for-sale/villas/{city}`, `Commercial` → `/for-sale/commercial-spaces/{city}`. First confirm `/for-sale/{city}` and `/for-rent/{city}` resolve (the `rent` ad template uses `/for-rent/{city}`); if `/for-sale/{city}` 404s use `/for-sale/properties/{city}`'s working equivalent. Icons: existing `/assets/icons/properties/*.png` where one fits, lucide otherwise.
- Phone order inside the hero via flex `order`: shortcuts (`max-md:order-1`), banner (`order-2`), search bar + chips (`order-3`); the existing `HomeSearch` card and 8-tile strip get `max-md:hidden!` (tablet/desktop untouched; the strip's `sm:hidden` quirk is irrelevant once phones hide it). `SeoH1` stays first in DOM.
- Banner: `phoneBanners.length > 0` → `HeroCarousel variant="phone-short"`: `max-md:` 2:1, `mx-4!`, `rounded-2xl`, uses `desktopImage` of the hero_mobile ad; search bar overlaps by 24px (`-mt-[24px]!`). Else → today's 4:5 phone render, no overlap. Desktop always uses `banners` as today.
- Remove the phone `min-h-[calc(100svh-…)]` (`max-md:min-h-0!`).
- `PhoneSearchBar`: button styled as input, magnifier left, `aria-label="Search properties"`, placeholder rotates every 3s through up to 4 strings built as `` `${unitType} in ${sublocation}` `` from the first sublocations/unit types of the current city (fallback `"Search area, project or property ID"`); respects `prefers-reduced-motion` (no rotation). Click → `openSearch()`.
- `RecentSearchChips`: after mount reads `readRecentSearches()`, shows up to 3 chips (clock icon + label → `href`); nothing rendered when empty.
- Offers carousel: phone image gets `max-md:rounded-2xl` and `mx-4!` to match the banner.
- Sections (`home-page.tsx` and its section components): phone vertical padding `max-md:py-7!` (≈24px); `SectionHeading` title `max-md:text-[22px]!`; Handpicked/Featured Projects cards `max-md:w-[160px]` snap rail; Sale/Rent `CardRail` tiles `max-md:h-[140px]`; "How can we help" `max-md:grid-cols-2!`, description `max-md:hidden!`, background illustration `max-md:hidden!`, `max-md:pb-10!`.

- [ ] **Step 1: Failing tests (hero-section):** with `phoneBanners=[ad]` the phone carousel renders `ad.desktopImage` in a `max-md:aspect-[2/1]` box; with `[]` the 4:5 phone image renders and no element has `-mt-[24px]!`; shortcuts render the 6 labels in order with the hrefs above for city `Coimbatore`; the old `HomeSearch` wrapper and strip carry `max-md:hidden!`; exactly one `h1`.
- [ ] **Step 2:** `npx vitest run src/components/site/home` → FAIL.
- [ ] **Step 3:** Implement as specified.
- [ ] **Step 4:** `npx vitest run src/components/site/home src/lib/ads.test.ts` → PASS. `npx tsc --noEmit` clean; `npx eslint` on touched files no new errors.
- [ ] **Step 5:** Checkpoint.

### Task 9: Verification

- [ ] **Step 1:** `npm run build` then `API_BASE_URL=https://www.majestanrealty.com/site-api npx next start -p 3022` (prod data; no `hero_mobile` ads exist there, so this checks the fallback). For the short banner, stub one item in a local run or test against a local backend with a seeded `hero_mobile` ad.
- [ ] **Step 2:** Headless screenshots (playwright-core + helium, see memory "headless-screenshots") of `/`, a listing, a property detail at widths 360, 390, 430, 768, 1280. Compare 768 and 1280 with the same shots of the live site: no visual differences on home/listing/detail.
- [ ] **Step 3:** `curl -s localhost:3022/ ` vs live: same count of `<h1`, `<h2`, `application/ld+json`, and set of `href`s (phone-only additions allowed: shortcut, tab bar links).
- [ ] **Step 4:** Lighthouse mobile on `/`: CLS ≤ live value.
- [ ] **Step 5:** Full suites: frontend `npx vitest run` (only the 4 known pre-existing failures: ProjectGallery ×2, property-wizard.schema, Step3Location), backend `npx jest`, CRM frontend `npx vitest run src/lib "src/app/(dashboard)/ads"`.
- [ ] **Step 6:** Report screenshots to the user; no commit until asked.
