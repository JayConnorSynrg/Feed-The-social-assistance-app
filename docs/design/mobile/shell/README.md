# Shell and global navigation (approval page A)

Owner goal: "the full app needs to be able to be used by the use on almost any phone with any size screen." This page decides how a member moves around FEED on a phone, in landscape and on a large screen, and what the frame around every panel looks like. Everything stays one page at `/`. Panels still switch with `setActivePanel()`, hashes and `PANEL_ALIASES` (`apps/web/src/components/layout/feed-shell.tsx:153-162`), and no routes are added.

Open `index.html` to compare the three side by side, or `variant-a.html`, `variant-b.html` and `variant-c.html` to see every frame and state. The sheets and drawers in the frames respond to taps.

## 1. Rounds

| round | date | commit | variants | owner choice |
|---|---|---|---|---|
| 1 | 2026-12-19 | c29d82c | A bottom tabs + More sheet · B top bar + drawer · C hub of tiles + slim bar | **B** (owner, 2026-12-19). Impact overview box dropped from the shell; impact metrics move to the profile and the social/community surfaces in their own rounds. Documents & Forms: signed-in members with user_role seeking or both only. |

## 2. Evidence

**Container widths, current versus proposed.** Line numbers are from `feed-shell.tsx` at develop 298412b.

| frame | current usable panel width | proposed (all variants on phones) |
|---|---|---|
| 320 | 320 − 2×16 outer `p-4` (:746) − 2×24 content `px-6` (:781) − 2×24 region `p-6` (:787) = **192** | 320 − 2×8 outer `p-2` − 2×16 main `p-4` = **272** (+80) |
| 390 | 390 − 32 − 48 − 48 = **262** | 390 − 16 − 32 = **342** (+80) |
| 844×390 | 844 ≥ `md` (768), so it gets the desktop layout: `w-24` rail (:324) + `p-8` (:746). The card is `max(400px, …)` tall (:750), taller than the 390px screen | A: 844 − 80 rail − 16 − 32 = **716**. B and C: 844 − 16 − 32 = **796** |
| 1280×800 | 1280 − 64 `p-8` − 96 rail − 48 − 48 = **1024** | A: same **1024**. B: 1280 − 64 − 256 side nav − 96 = **864**. C: 1280 − 64 − 96 = **1120** |

**Card height.** Today the card is `h-[max(400px,calc(100vh-250px))]` (:750). The metrics card (:793) and a `pt-20` spacer (:810) sit below it, so the page scrolls and `100vh` ignores the browser's toolbars. Proposed: the body is `h-dvh`, and the card is `flex-1 min-h-0` between the top safe-area inset and the bottom bar (A and C) or the bottom inset (B). Only the panel's `<main>` scrolls.

**Nav defects designed out.**
- The bottom nav keeps the first 5 role-filtered items (:491-493).
- The hamburger lists only Home, AI Assistant, Resources and Community, plus Admin (:102-107, :272-305).
- So below `md`, Documents & Forms, Get Help and Settings can only be reached by typing a hash. Settings is also the only way in to `/moderation/org` for organization admins.

**Role gate (owner ruling).** Documents & Forms appears only for signed-in members whose `profiles.user_role` is `seeking` or `both` (owner, 2026-12-19), and is hidden for logged-out visitors and guests in every frame. Today `app/page.tsx:127-133` never passes `userRole`, and FeedShell defaults it to `'recipient'` (:652). As a result, logged-out visitors and guests get Documents in the desktop rail and the phone bottom nav. The builder has to pass the profile's role, which lives in the `profiles.user_role` column (`packages/database/types.ts:2542`), and show no gated item while auth is loading.

**"Welcome back, User!"** (:384, :403) is replaced. Logged-out visitors and guests see `welcome` ("Welcome to FEED", `lib/i18n.ts`). Members see `welcomeBack` with their name (`lib/i18n-overview.ts`).

**Longest locale.** I summed the shell-relevant dictionary keys for all 14 locales: `i18n.ts` (goHome, signIn, signUpLabel, tryAgain, welcome), `i18n-overview.ts` (welcomeBack, friend, 5 titles + 5 bodies), `i18n-feed-chrome.ts` (feedTitle, tabMessages, createAccount, guestPrompt) and `i18n-errors.ts` (panelError). The results are en 553, es 661, ht 532, vi 596, ar 504, zh 173, so 669, fr 704, pt 658, ru 642, ko 294, **tl 770 (winner)**, am 402, hmn 704. The long-string frames use the `tl` strings verbatim, and the RTL frames use `ar`.

**Shell strings are English-only today.** The nav labels (:122-131, :483-490), the guest banner (:763), Sign out (:239) and "More" have no dictionary keys. The locale frames therefore use the nearest existing keys: Home = `goHome`, Map = `findResourcesTitle`, Community = `feedTitle`. Settings, More, Account and Sign out fall back to English, as the app does today. To build, the app needs a small shell dictionary with **short nav labels**. The `tl` frame shows why: "Maghanap ng mga mapagkukunan" clamps to 2 lines in a 78px tab (screens `a-390x844-member-populated-tl.png`).

## 3. Variants

All three variants share the same frame decisions:
- Outer `p-2` on phones.
- One card (`bg-stone-50/95`, `rounded-2xl`) with no nested inner card.
- Labels at `text-xs` (12px) rather than the current 10px.
- Logical properties throughout, so the RTL frames mirror.
- The metrics card moves into Home, because its Welcome card and quick links duplicate Home and the nav. Its "Impact overview" box (:432-441) is a placeholder with no capability, so I propose dropping it (owner decision).
- A panel-error "Try again" button at 44px; it is 24px today (`panel-error-boundary.tsx:94`).
- An auth-loading skeleton that shows no role-gated items until auth resolves.

The variants differ in structure, not in styling.

- **A — Bottom tab bar (4) + More sheet.** Home, Assistant, Map and Community are one tap away at the thumb. "More" opens the `motion` bottom sheet (the winner of the sheet spike) with Programs, Get Help, Documents (when the role allows) and Settings, then the account section. The handle is a button that cycles half ↔ full. In landscape the same five become a start-side rail (80px), which frees the full height. On desktop an icon rail lists every panel. The structural idea is that the most-used destinations are always visible and the rest sit behind one predictable button.
- **B — Top app bar + navigation drawer.** There is no bottom bar, so content gets the full height. The ☰ button opens a start-edge drawer that lists every panel by its full name in groups (Find help / Community / Yours), with the account section on top for visitors and at the bottom for members. Each screen pins its own primary action at the bottom for the thumb; on Home that is "Find Resources", which goes to Map. On desktop the drawer stays open as a labelled 256px side nav. The structural idea is that navigation is hidden until asked for and the screen belongs to the task.
- **C — Hub of tiles + slim bottom bar.** Home is a hub with a tile for every panel and its one-line description from `i18n-overview.ts`. Map gets the wide tile. A slim bar with 3 buttons (Hub, Assistant, Account) is always present. On desktop a top strip lists every panel. The structural idea is that people choose a destination by understanding it rather than by recognising an icon, which suits first-time and low-literacy members.

### Taps to every panel (signed-in member, from Home, 320px phone)

| destination | A | B | C |
|---|---|---|---|
| Home | 1 (tab, or logo) | 2 (☰ → Home); desktop 1 | 1 (Hub) |
| AI Assistant | 1 | 2 | 1 (bar) |
| Resource Map | 1 | 1 on Home (pinned action), otherwise 2 | 1 from Home, otherwise 2 |
| Community & Messages | 1 | 2 | 1 from Home, otherwise 2 |
| Browse Programs | 2 (More → row) | 2 | 1 from Home, otherwise 2 |
| Get Help Finding Resources | 2 | 2 | 1 from Home, otherwise 2 |
| Documents & Forms (gated roles) | 2 | 2 | 1 from Home, otherwise 2 |
| Settings | 2 | 2 | 2 (Account → Settings, or Hub → tile) |
| Sign out / Sign in / Sign up | 2 (More) · Sign in 1 in top bar when logged out | 2 (☰) · Sign in 1 in top bar | 2 (Account) · Sign in/up 1 on the hub when logged out |
| Admin (`/moderation`, admin tier only) | 2 (More row) | 2 (drawer row) | 2 (Hub tile) |
| Sub-tabs (Messages, Events, Petitions, Businesses, Organizations, Applications via `PANEL_ALIASES`) | panel + 1 | panel + 1 | panel + 1 |

Every panel is within 2 taps on a 320px phone in all three variants. The Admin row and tile are not drawn because the framed member is not an admin; they would follow the same row and tile pattern.

## 4. Control placement

Sizes are measured in the rendered frames, as the minimum–maximum across all frames where the control appears. Panel switches all call `setActivePanel(...)`, and every overlay is a sheet or drawer inside the single page. The only drag in any variant is dragging the sheet in A and C, and the drawer in B can be swiped closed. Each has a tap alternative: the handle button, × and the scrim.

### Variant A

| element | `data-control` | action | size WxH px (min–max across frames) | primary? | tap alternative to drag |
|---|---|---|---|---|---|
| More: Browse Programs | `a-more-programs` | setActivePanel('programs') + close sheet | 320–390 x 56–56 | yes | — |
| More: Get Help Finding Resources | `a-more-wizard` | setActivePanel('wizard') + close sheet | 320–390 x 56–56 | yes | — |
| More: Settings | `a-more-settings` | setActivePanel('settings') + close sheet | 320–390 x 56–56 | yes | — |
| more: Sign up | `a-more-signup` | link to /signup | 175x48 | yes | — |
| more: Sign in | `a-more-signin` | link to /login | 175x48 | yes | — |
| Top bar: Sign in | `a-top-signin` | link to /login | 91x44 | yes | — |
| FEED logo | `a-logo` | setActivePanel('overview') | 88x44 | yes | — |
| Home: Sign up | `a-home-signup` | link to /signup | 132–167 x 48–48 | yes | — |
| Home: Sign in | `a-home-signin` | link to /login | 132–167 x 48–48 | yes | — |
| Home quick action: Resource Map | `a-home-map` | setActivePanel('map') | 233–342 x 78–78 | yes | — |
| Home quick action: AI Assistant | `a-home-chat` | setActivePanel('chat') | 233–342 x 78–78 | yes | — |
| Home quick action: Browse Programs | `a-home-programs` | setActivePanel('programs') | 233–342 x 78–78 | yes | — |
| Tab: Home | `a-tab-overview` | setActivePanel('overview') | 64–79 x 64–78 | yes | — |
| Tab: Assistant | `a-tab-chat` | setActivePanel('chat') | 64–79 x 64–78 | yes | — |
| Tab: Map | `a-tab-map` | setActivePanel('map') | 64–79 x 64–78 | yes | — |
| Tab: Community | `a-tab-feed` | setActivePanel('feed') | 64–79 x 64–78 | yes | — |
| Tab: More | `a-tab-more` | open More sheet | 64–79 x 64–78 | yes | — |
| More: Documents & Forms | `a-more-documents` | setActivePanel('documents') + close sheet | 320–390 x 56–56 | yes | — |
| more: Sign out | `a-more-signout` | signOut() then router.push('/login') | 320–390 x 48–48 | yes | — |
| Top bar: avatar | `a-top-avatar` | open More sheet (account section) | 44x44 | yes | — |
| Sheet scrim | `a-sheet-scrim` | close sheet | 320–390 x 568–844 | no | — |
| Sheet handle (button) | `a-sheet-handle` | cycle height half ↔ full (drag also works) | 320–390 x 44–44 | yes | is itself the tap alternative: tap cycles half → full → half |
| Sheet close × | `a-sheet-close` | close sheet | 44x44 | yes | — |
| more: Create free account | `a-more-create` | link to /signup | not framed (guest sheet) | yes | — |
| Guest banner: Create free account | `a-guest-signup` | link to /signup | 134x44 | no | — |
| Panel error: Try again | `a-error-retry` | PanelErrorBoundary retry (re-render panel) | 104x44 | yes | — |
| Rail: Home | `a-rail-overview` | setActivePanel('overview') | 83x64 | yes | — |
| Rail: AI Assistant | `a-rail-chat` | setActivePanel('chat') | 83x64 | yes | — |
| Rail: Resource Map | `a-rail-map` | setActivePanel('map') | 83x64 | yes | — |
| Rail: Browse Programs | `a-rail-programs` | setActivePanel('programs') | 83x64 | yes | — |
| Rail: Community & Messages | `a-rail-feed` | setActivePanel('feed') | 83x64 | yes | — |
| Rail: Documents & Forms | `a-rail-documents` | setActivePanel('documents') | 83x64 | yes | — |
| Rail: Get Help Finding Resources | `a-rail-wizard` | setActivePanel('wizard') | 83x64 | yes | — |
| Rail: Settings | `a-rail-settings` | setActivePanel('settings') | 83x64 | yes | — |
| Top bar: Sign out | `a-desk-signout` | signOut() then router.push('/login') | 77x44 | yes | — |

### Variant B

| element | `data-control` | action | size WxH px (min–max across frames) | primary? | tap alternative to drag |
|---|---|---|---|---|---|
| Top bar: Menu ☰ | `b-menu` | open navigation drawer | 44x44 | yes | — |
| Top bar: Sign in | `b-top-signin` | link to /login | 71x44 | yes | — |
| Home: Sign up | `b-home-signup` | link to /signup | 132–167 x 48–48 | yes | — |
| Home: Sign in | `b-home-signin` | link to /login | 132–167 x 48–48 | yes | — |
| Home quick action: Resource Map | `b-home-map` | setActivePanel('map') | 260–342 x 78–78 | yes | — |
| Home quick action: AI Assistant | `b-home-chat` | setActivePanel('chat') | 260–342 x 78–78 | yes | — |
| Home quick action: Browse Programs | `b-home-programs` | setActivePanel('programs') | 260–342 x 78–78 | yes | — |
| Pinned primary: Find Resources | `b-cta-map` | setActivePanel('map') | 163–358 x 44–48 | yes | — |
| Top bar: avatar | `b-top-avatar` | open drawer (account section at top) | 44x44 | yes | — |
| Drawer scrim | `b-scrim` | close drawer | 320–390 x 568–844 | no | — |
| FEED logo | `b-logo` | setActivePanel('overview') | 88x44 | yes | — |
| Drawer close × | `b-close` | close drawer | 44x44 | yes | — |
| Drawer: Resource Map | `b-dr-map` | setActivePanel('map') + close drawer | 272–320 x 48–48 | yes | — |
| Drawer: Browse Programs | `b-dr-programs` | setActivePanel('programs') + close drawer | 272–320 x 48–48 | yes | — |
| Drawer: Get Help Finding Resources | `b-dr-wizard` | setActivePanel('wizard') + close drawer | 272–320 x 48–48 | yes | — |
| Drawer: AI Assistant | `b-dr-chat` | setActivePanel('chat') + close drawer | 272–320 x 48–48 | yes | — |
| Drawer: Community & Messages | `b-dr-feed` | setActivePanel('feed') + close drawer | 272–320 x 48–48 | yes | — |
| Drawer: Home | `b-dr-overview` | setActivePanel('overview') + close drawer | 272–320 x 48–48 | yes | — |
| Drawer: Documents & Forms | `b-dr-documents` | setActivePanel('documents') + close drawer | 272–320 x 48–48 | yes | — |
| Drawer: Settings | `b-dr-settings` | setActivePanel('settings') + close drawer | 272–320 x 48–48 | yes | — |
| dr: Sign out | `b-dr-signout` | signOut() then router.push('/login') | 272–320 x 48–48 | yes | — |
| Guest banner: Create free account | `b-guest-signup` | link to /signup | 134x44 | no | — |
| dr: Sign up | `b-dr-signup` | link to /signup | 140x48 | yes | — |
| dr: Sign in | `b-dr-signin` | link to /login | 140x48 | yes | — |
| Panel error: Try again | `b-error-retry` | PanelErrorBoundary retry (re-render panel) | 104x44 | yes | — |
| Side nav: Resource Map | `b-side-map` | setActivePanel('map') | 239x48 | yes | — |
| Side nav: Browse Programs | `b-side-programs` | setActivePanel('programs') | 239x48 | yes | — |
| Side nav: Get Help Finding Resources | `b-side-wizard` | setActivePanel('wizard') | 239x48 | yes | — |
| Side nav: AI Assistant | `b-side-chat` | setActivePanel('chat') | 239x48 | yes | — |
| Side nav: Community & Messages | `b-side-feed` | setActivePanel('feed') | 239x48 | yes | — |
| Side nav: Home | `b-side-overview` | setActivePanel('overview') | 239x48 | yes | — |
| Side nav: Documents & Forms | `b-side-documents` | setActivePanel('documents') | 239x48 | yes | — |
| Side nav: Settings | `b-side-settings` | setActivePanel('settings') | 239x48 | yes | — |
| side: Sign out | `b-side-signout` | signOut() then router.push('/login') | 255x48 | yes | — |

B drawer: swipe-to-close is optional; × (`b-close`) and the scrim (`b-scrim`) are the tap alternatives.

### Variant C

| element | `data-control` | action | size WxH px (min–max across frames) | primary? | tap alternative to drag |
|---|---|---|---|---|---|
| FEED logo | `c-logo` | setActivePanel('overview') | 88x44 | yes | — |
| Hub: Sign up | `c-home-signup` | link to /signup | 132–167 x 48–48 | yes | — |
| Hub: Sign in | `c-home-signin` | link to /login | 132–167 x 48–48 | yes | — |
| Hub tile: Resource Map | `c-tile-map` | setActivePanel('map') | 272–555 x 125–125 | yes | — |
| Hub tile: AI Assistant | `c-tile-chat` | setActivePanel('chat') | 132–274 x 125–145 | yes | — |
| Hub tile: Browse Programs | `c-tile-programs` | setActivePanel('programs') | 132–274 x 125–145 | yes | — |
| Hub tile: Community & Messages | `c-tile-feed` | setActivePanel('feed') | 132–274 x 125–145 | yes | — |
| Hub tile: Get Help Finding Resources | `c-tile-wizard` | setActivePanel('wizard') | 132–274 x 125–145 | yes | — |
| Hub tile: Settings | `c-tile-settings` | setActivePanel('settings') | 132–274 x 96–145 | yes | — |
| Bar: Hub | `c-bar-overview` | setActivePanel('overview') (the hub) | 107–281 x 48–56 | yes | — |
| Bar: Assistant | `c-bar-chat` | setActivePanel('chat') | 107–281 x 48–56 | yes | — |
| Bar: Account | `c-bar-user` | open Account sheet | 107–281 x 48–56 | yes | — |
| acct: Sign out | `c-acct-signout` | signOut() then router.push('/login') | 320–390 x 48–48 | yes | — |
| Account sheet: Settings | `c-acct-settings` | setActivePanel('settings') + close sheet | 320–390 x 48–48 | yes | — |
| Sheet scrim | `c-sheet-scrim` | close sheet | 320–390 x 568–844 | no | — |
| Sheet handle (button) | `c-sheet-handle` | cycle height half ↔ full (drag also works) | 320–390 x 44–44 | yes | is itself the tap alternative: tap cycles half → full → half |
| Sheet close × | `c-sheet-close` | close sheet | 44x44 | yes | — |
| Hub tile: Documents & Forms | `c-tile-documents` | setActivePanel('documents') | 132–274 x 125–145 | yes | — |
| Guest banner: Create free account | `c-guest-signup` | link to /signup | 134x44 | no | — |
| acct: Sign up | `c-acct-signup` | link to /signup | 175x48 | yes | — |
| acct: Sign in | `c-acct-signin` | link to /login | 175x48 | yes | — |
| Panel error: Try again | `c-error-retry` | PanelErrorBoundary retry (re-render panel) | 104x44 | yes | — |
| Top strip: Home | `c-strip-overview` | setActivePanel('overview') | 76x44 | yes | — |
| Top strip: AI Assistant | `c-strip-chat` | setActivePanel('chat') | 107x44 | yes | — |
| Top strip: Resource Map | `c-strip-map` | setActivePanel('map') | 76x44 | yes | — |
| Top strip: Browse Programs | `c-strip-programs` | setActivePanel('programs') | 110x44 | yes | — |
| Top strip: Community & Messages | `c-strip-feed` | setActivePanel('feed') | 122x44 | yes | — |
| Top strip: Documents & Forms | `c-strip-documents` | setActivePanel('documents') | 122x44 | yes | — |
| Top strip: Get Help Finding Resources | `c-strip-wizard` | setActivePanel('wizard') | 105x44 | yes | — |
| Top strip: Settings | `c-strip-settings` | setActivePanel('settings') | 101x44 | yes | — |
| Top bar: Account | `c-desk-account` | open Account popover (name, Sign out) | 137x44 | yes | — |

## 5. Capability coverage

Every control the current shell offers, and where it lives in each variant.

| current control / capability | file:line | A | B | C |
|---|---|---|---|---|
| Logo → Overview | feed-shell.tsx:186 | top bar logo | drawer logo; desktop side-nav logo | top bar logo |
| Desktop top text nav (Home, AI Assistant, Resources, Community) | :102-107, :190-215 | replaced by the rail (same destinations) | replaced by the side nav | top strip (all panels) |
| Sidebar: 8 panels, Documents role-gated | :122-131, :312-345 | 4 tabs + More sheet; desktop rail | drawer; desktop side nav | hub tiles + bar; desktop strip |
| Admin link to `/moderation` (admin tier) | :111, :181, :321 | More row | drawer row | hub tile |
| Name + avatar initial (shown only) | :219-226 | avatar button opens the account section | account section at the top of the drawer | Account sheet / desktop account button |
| Sign out | :230-240 | More → Sign out (desktop: top bar) | drawer → Sign out (desktop: side-nav foot) | Account → Sign out |
| Log In / Sign Up (logged-out) | :244-258 | top bar Sign in + Home Sign up/Sign in + More | top bar Sign in + drawer Sign up/Sign in | hub Sign up/Sign in + Account sheet |
| Hamburger + mobile menu (4 items) | :263-305 | removed (More covers every panel) | becomes the drawer (all panels) | removed (hub covers every panel) |
| Mobile bottom nav (first 5 only) | :491-519 | 4 tabs + More (all panels) | removed | slim 3-button bar |
| Guest banner + Create free account | :755-770 | kept under the top bar, link 44px tall; also in More | kept; also in drawer | kept; also in Account sheet |
| Metrics card: Welcome card (date, role tagline) | :384-410 | Home header | Home header | hub header |
| Metrics card: Quick links (Map, Community) | :445-456 | Home quick actions + tabs | Home quick actions + pinned action | hub tiles |
| Metrics card: Impact overview placeholder | :432-441 | proposed for removal (no capability) | same | same |
| Auth loading skeleton | app/page.tsx:115-122 | frame `loading` | frame `loading` | frame `loading` |
| Panel error boundary + Try again | panel-error-boundary.tsx:84-97 | frame `error`, button 44px | same | same |
| Hash deep links, Back/Forward, aliases, focus | :153-162, :546-720 | unchanged | unchanged | unchanged |

## 6. Reflow at 320

Every frame passes at 320×568, as do 390, 844×390 and 1280. No document scrolls sideways, no scroll container is wider than its box, and nothing visible is left off-screen. No frame on this page includes a map canvas, so the map-canvas exemption is not used here; it applies on approval page C.

## 7. Self-check

| variant | frames | overflow fails | targets measured | target fails (<44 primary / <24 any) | text nodes checked | contrast fails |
|---|---|---|---|---|---|---|
| A | 15 | 0 | 193 | 0 | 277 | 0 |
| B | 15 | 0 | 157 | 0 | 262 | 0 |
| C | 15 | 0 | 186 | 0 | 292 | 0 |

Run: Playwright chromium, one frame per page load at its exact viewport (`variant-x.html?solo=<frame>`). Overflow = `documentElement.scrollWidth > clientWidth`, any scroll container wider than its box, or any visible element outside the viewport and not clipped (sheets excluded); also fails on a literal `undefined` in the text. Targets = `getBoundingClientRect()` of every visible `[data-control]`. Contrast = computed `color` against the composited background chain, with a dark-wheat backstop `rgb(140,116,70)` under translucent cards (worst case). Screenshots: `screens/<variant>-<w>x<h>-<audience>-<state>[-<locale>].png` (45 files).

## 8. Trade-offs

**A — Bottom tabs + More**
- Gains: the 4 main destinations are one tap from the thumb on every screen. The current `MobileBottomNav` (:487-519) already sits in this slot, so A is the smallest change, and it follows Apple's "five or fewer, then More" and Material's 3–5 destinations. The landscape rail fixes 844×390.
- Costs: a 64px bar plus the safe-area inset is always present. Programs, Get Help, Documents and Settings are hidden behind "More", so they are less discoverable. Long locales clamp the tab labels to 2 lines (tl), which needs short nav keys.

**B — Top bar + drawer**
- Gains: the most content height of the three. Full panel names wrap freely in the drawer, which makes it the best fit for long locales. The same drawer works at every size.
- Costs: every panel costs 2 taps, and ☰ sits at the top start corner, the hardest reach for one-handed use. Members cannot see where else they could go (drawers are known to lower discovery). Each panel needs its own pinned primary action to keep the thumb rule.

**C — Hub + slim bar**
- Gains: the most self-explanatory. Each destination shows its purpose in the member's language, which suits first-time, low-literacy and guest visitors. The slim bar is short (56px).
- Costs: switching between two non-hub panels takes 2 taps every time (Hub, then tile). Home becomes navigation, so today's Overview content (recent activity, reminders) would need a place on the hub, which affects page B. The hub grows as roles add tiles.

## 9. Recommendation

**A.** It is the only variant that puts the four everyday destinations (Home, Assistant, Map, Community) one tap from the thumb on a 320px phone. Every other panel stays at 2 taps, and Documents remains correctly role-gated. A builds on the existing bottom-nav slot and the `motion` sheet that won the spike, so it costs the fewest new primitives. Its main weakness is clamped labels in long locales, and a short-label shell dictionary fixes that. The dictionary is needed under any variant, because the shell is English-only today. If the owner wants first-visit discoverability more than one-tap switching, C is the alternative.

## 10. Build

Built from variant B on branch `feat/feed-mobile-shell` (`apps/web/src/components/layout/feed-shell.tsx`, `app/page.tsx`, `lib/panel-access.ts`, `lib/i18n-shell.ts`; spec `apps/web/e2e/mobile-shell.spec.ts`). The drawer is a native modal `<dialog>`; from `lg` (1024px) it stays open as the side menu, so 768–1023 (tablet portrait) and 844×390 use the drawer. Documents & Forms is gated by `documentsAccess()` (`lib/panel-access.ts`); a viewer who may not open it lands on Home. The Impact overview box is dropped (owner, round 1); the Welcome card and Quick links moved to Home, which already carried them.
