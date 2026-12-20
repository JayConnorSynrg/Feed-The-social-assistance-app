# Community sections — Events, Businesses, Organizations, Petitions (approval page F)

Owner goal: "the full app needs to be able to be used by the use on almost any phone with any size screen." This page decides how a member on a 320px phone finds, filters and acts on items in the four Community list sections, and how the check-in sheet and the event admin dialogs behave. Messages is page G and is not covered here.

**Round 2:** see the Round 2 section below and `variant-d.html`. Round 1: open `index.html` to compare the three side by side (Events list and check-in at 390×844), or `variant-a.html`, `variant-b.html`, `variant-c.html` for every frame and state. Each caption links to a single frame (`?frame=<id>`). Frames are built with DOM APIs (`DOMParser` + `iframe.srcdoc`); `document.write` is not used.

Fixed inputs these variants fit: shell B (top bar + ☰ drawer, 256px side nav from 1024px; `docs/design/mobile/shell/README.md`), community C (sections open from the ☰ drawer; `docs/design/mobile/community/README.md`, `feed-shell.tsx:210-218`), map A (`components/ui/bottom-sheet.tsx` with a handle button, reused here for sheets).

## 1. Rounds

| round | date | commit | variants | owner choice |
|---|---|---|---|---|
| 1 | 2026-12-19 | 098ee21 | A one list template + section switcher · B section-specific cards + filter sheet · C agenda-first events + expanding directory | **A + C combined, plus B's tiles** (2026-12-20). Verbatim: "I want Variant A and C combined the search from A and the calender nav must be two different tabs. the search should expand to show the selectors like panntry, meal, clinic. and the expand in place C as well." Addition: "also use the tiles of b". Addition: "the B tiles also have the two buttons details and I'm here, the I'm here should be "check in"" |
| 2 | 2026-12-20 | (set below) | D: Search tab with expanding category chips + Calendar tab (Events) + B tiles that expand in place; a, b, c kept for comparison | pending |

## Round 2 — Variant D (owner's combination)

Open `variant-d.html` (56 frames) or `index.html` (D first, then the round-1 A, B, C, which are unchanged).

### D.1 What D is

- **Search tab** (A): a search field under the tabs. Focusing it expands it in place to show **category chips** drawn from the section's own stored category field. Chips are single-select (`aria-pressed`). "All" clears the filter. The chips stay visible while one is active.
- **Calendar tab** (C), for **Events only**: C's day strip with a day-by-day agenda built from the same tiles. Selecting a day scrolls the agenda to that day.
- **Tiles** (B) are the list items in both tabs. Events show a date block, a check-in button and Details. Businesses show a cover photo, "open now", Call and Details. Organizations show Call, Website and Details. Petitions show the large signature count, Sign (or Withdraw) and Details.
- **Expand in place** (C). Details is the tile's only expand button: it carries `aria-expanded` and `aria-controls`, its label switches between Details and Hide details, and focus stays on it. A tap on the tile header forwards to Details; the header is not a second focusable control. One tile is open at a time. On landscape and desktop the open tile spans both grid columns.
- **Sections** are switched from the ☰ drawer, as the community round decided. D has no in-panel switcher: the Search/Calendar tabs live inside a section, so A's switcher would stack a second tab row on top and was not needed.
- **Admin**: the event ⋯ menu is C's popover. Edit event, Add dates and Cancel date are C's in-panel views, each with Back and a pinned footer. Edit in admin, Add a local business and Add organization stay where they were in round 1.

**The tile, the expanded tile and the always-visible action at 320.** The action bar stays directly under the tile header whether the tile is open or closed. It holds the main action (Check in / Call / Sign) and Details as two separate buttons, and the details open *below* that bar. The expanded region never repeats a control or a fact that the header or bar already shows: an event adds only its capacity and notes, and a business adds Website and Email but not Call. A screen reader therefore meets each control once. **Check in takes 2 taps:** Check in expands the tile with the inline check-in step (tap 1), then submit (tap 2). While the step is open, it replaces the bar's check-in button so that only one check-in control exists. In the build, focus moves to the step heading (`tabindex="-1"`).

**What Details does.** It expands the tile in place, the same as tapping the tile header. That makes it partly redundant, but the owner named it, so it stays as the single keyboard and screen-reader control for expansion. The header tap is a pointer convenience only. Finding: for events, the header already shows the date, place, type and walk-in, so Details adds only capacity and notes (the sample tiles with neither show an almost empty region).

**Tablist.** `role="tablist"` holds two `role="tab"` elements with `aria-selected` and `aria-controls`. Only the selected tab has `tabindex="0"`, so the tablist is one tab stop. Left and Right arrows (mirrored under `dir="rtl"`), Home and End move between tabs and switch the panel. Both panels are in the DOM and the inactive one is `hidden`. Petitions keeps its existing All/Signed tablist; it has no Search/Calendar tabs, so tablists are never nested.

### D.2 Category chips per section (real stored values; read 2026-12-20, service-role SELECT-only PostgREST GET; counts and values only)

| section | field (vocabulary source) | live prod distinct values | chips (labels) | label source (14 locales) |
|---|---|---|---|---|
| Events | `assistance_events.event_type` (`lib/i18n-event-forms.ts:3186` `EVENT_TYPES` = distribution, meal, pantry, clinic, other) | `distribution` ×1 (1 series, 21 upcoming occurrences) | All · Distribution · Meal · Pantry · Clinic (+ Other when present) | `ef.typeDistribution/Meal/Pantry/Clinic/Other` (`i18n-event-forms.ts:3189`) |
| Businesses | `organizations.business_category` (`lib/business-vocab.ts:10`: food, housing, health, legal, employment, childcare, transportation, education, financial, retail, other) | `null` ×2 (the business row has no category set) | Food · Retail · Transportation in the mock; **none today** | `bz.cat*` (`i18n-feed-businesses.ts:60`) |
| Organizations | `organizations.org_type` (`lib/org-vocab.ts:18`: food_bank, pantry, shelter, clinic, mutual_aid, other, community, nonprofit, government) | `community` ×1 (+ `business` ×1, shown under Businesses) | Community · Food bank · Shelter · Clinic in the mock; **only Community today** | `orgFormT(orgTypeKey())` (`components/org-form/org-labels.ts`) |
| Organizations, linked resources | `org_resources` → `resources.category` (`lib/resource-categories.ts` `CATEGORY_META`, the Resource Map's labels) | `org_resources` has **0 rows** | not used (no rows to filter by) | `i18n-resource-categories.ts` |
| Petitions | `petitions.cause_category` (`i18n-feed-petitions.ts:782` `PETITION_CATEGORIES`) | `land_rights` ×1, `infrastructure` ×1 | All · Infrastructure · Land rights | `pe.cat*` |

**Rule.** A chip appears only when at least one loaded row has that value, in vocabulary order. A row with a null field matches only "All". When no loaded row has any value (businesses in prod today), the search field still works but there is no chip row to expand to. Every section has a category field of its own, so no section is left with a chip that cannot apply.

**Map wording.** The owner's examples (pantry, meal, clinic) are event types and org types, not Resource Map categories. The map's `CATEGORY_META` covers resources only. Where they overlap, the wording differs: business `health` reads "Health" but the map reads "Healthcare", and business `employment` reads "Employment" but the map reads "Jobs". The chips use each section's own dictionary labels, which already exist in all 14 locales.

**Prod reality.** With today's data, Events would show one chip (Distribution), Businesses none, Organizations one (Community) and Petitions two. The mock rows are invented within the same vocabularies.

### D.3 Label changes for the build

| current key | current label (en) | D label | owner quote | locales |
|---|---|---|---|---|
| `checkinHere` (in-window, `i18n-event-forms.ts:136`, `CHECKIN_KEYS.in_window` `:3226`) | "I'm here" (es "Ya llegué", ar "أنا هنا", hmn "Kuv tuaj txog lawm") | **"Check in"** | "the B tiles also have the two buttons details and I'm here, the I'm here should be "check in"" | **No dictionary has a "Check in" string yet.** All 13 non-English locales need a new translation, and the en value changes. The ar and hmn frames show the English fallback marked `lang="en"`; no translation is invented. |
| `checkinEarly` (before the window) | "Check in early" | unchanged | — | already in all 14 locales |

Before-window wording: the only before-window button label is "Check in early". "I'm coming" appears only in code comments (`lib/event-checkin.ts:40`, `checkin-sheet.tsx:39`). Next to "Check in", "Check in early" reads as the same action, so it is consistent. Recommendation: keep "Check in" / "Check in early" as the one wording family.

Other D strings with no dictionary key yet (drawn in English, `lang="en"`): Search, Calendar, Category, All, Details, Hide details, Choose a day, "N of M events", and the day-heading dates.

### D.4 Where every round-1 control lives in D

| round-1 control(s) | D home |
|---|---|
| `seg-*` (A section switcher) | ☰ drawer `drawer-*` (unchanged from community C) |
| `filter` (A chips), `filters`/`filters-clear`/`filters-apply` (B sheet) | `cat-chip`, shown when the search expands |
| `sort` (B: Nearest first / A–Z) | Nearest first stays the fixed order (as in the app today). A–Z was a B proposal, not a current capability, so it is dropped |
| `search`, `search-toggle` (C) | `search` in the Search tab |
| `day` (C) | `day` in the Calendar tab |
| `open-item`, `event-details`, `biz-details`, `org-details`, `pet-details`, `agenda-item`, `dir-item`, `pet-item` | `tile-details` (Details / Hide details, expand in place) |
| `checkin`, `detail-checkin`, `hh-±`, `anon`, `checkin-submit`, `checkin-cancel`, `checkin-done`, `checkin-create`, `checkin-signin` | the tile's `checkin`, then the inline step (C). Success shows inline, and Hide details collapses it |
| `event-menu`, `menu-*`, `menu-scrim` | C's popover |
| edit / add-dates / cancel-date fields and buttons, `view-back` | C's in-panel views |
| `call`, `website`, `email`, `photo`, `open-page`, `linked-resource` | tile bar (Call; Website for orgs), otherwise the expanded region |
| `sign`, `withdraw`, `pet-tab`, `faq` | tile bar, the All/Signed tablist, and the FAQ below the list |
| `add-business`, `add-org`, `edit-in-admin`, `create-account`, `signin-prompt`, `retry`, shell and drawer controls | unchanged |
| `sheet-scrim`, `sheet-handle`, `sheet-close` | none: D has no sheets on any size |

### D.5 Control placement (measured in the D frames)

| element | `data-control` | action | size WxH px (min–max) | primary? | tap alternative to drag |
|---|---|---|---|---|---|
| Top bar ☰ | `shell-menu` | open navigation drawer | 44×44 | yes (≥44) | — |
| Top bar avatar | `shell-avatar` | open account menu (shell B) | 44×44 | yes (≥44) | — |
| Tab: Search (Events) | `tab-search` | role=tab; shows the Search panel (arrow keys move between tabs) | 144×44 – 472×44 | yes (≥44) | — |
| Tab: Calendar (Events) | `tab-calendar` | role=tab; shows the day strip + day-by-day agenda | 144×44 – 472×44 | yes (≥44) | — |
| Search field | `search` | client-side filter of the loaded list (name, description, city) | 272×44 – 912×44 | yes (≥44) | — |
| Tile: Check in / Check in early | `checkin` | expand the tile with the inline check-in step (tap 1 of 2) | 126×44 – 438×44 | yes (≥44) | — |
| Tile: Details / Hide details | `tile-details` | expand/collapse the tile in place (aria-expanded; a tap on the tile header does the same) | 103×44 – 432×80 | yes (≥44) | — |
| Category chip (search expanded) | `cat-chip` | single-select filter on the section's stored category field; All clears | 41×36 – 125×36 | no (≥24) | — |
| Day strip day | `day` | scroll the agenda to that day | 48×56 | yes (≥44) | strip also scrolls by swipe; every day is a tap target |
| Top bar Sign in | `shell-signin` | link to /login | 71×44 | yes (≥44) | — |
| Event ⋯ (org/platform admins) | `event-menu` | open event admin menu (event-card-admin-menu.tsx) | 44×44 | yes (≥44) | — |
| Household − | `hh-minus` | household size − 1 (min 1) | 44×44 | yes (≥44) | — |
| Household + | `hh-plus` | household size + 1 (max 20) | 44×44 | yes (≥44) | — |
| Check in anonymously | `anon` | toggle anonymous check-in | 220×52 – 290×100 | yes (≥44) | — |
| Inline check-in: Cancel | `checkin-cancel` | collapse the check-in step | 107×44 – 142×44 | yes (≥44) | — |
| Check-in submit | `checkin-submit` | submit check-in RPC (tap 2 of 2) | 105×44 – 140×44 | yes (≥44) | — |
| Guest banner: Create free account | `shell-guest-signup` | link to /signup | 117×32 | no (≥24) | — |
| Check-in guest: Create free account | `checkin-create` | link to /signup | 264×44 | yes (≥44) | — |
| Check-in logged out: Sign in | `checkin-signin` | link to /login | 264×44 | yes (≥44) | — |
| Menu backdrop | `menu-scrim` | close menu | 390×844 | no (≥24) | — |
| Menu: Edit event | `menu-edit` | open edit dialog | 230×48 | yes (≥44) | — |
| Menu: Add dates | `menu-add-dates` | open add-dates dialog | 230×48 | yes (≥44) | — |
| Menu: Cancel date | `menu-cancel-date` | open cancel-date confirm | 230×48 | yes (≥44) | — |
| Menu: Edit in admin | `menu-edit-admin` | ClientAdminEditLink to /moderation | 230×48 | yes (≥44) | — |
| In-panel view: Back | `view-back` | return to the agenda | 162×44 | yes (≥44) | — |
| Edit: Title | `f-title` | text input | 272×44 – 342×44 | yes (≥44) | — |
| Edit: Event type | `f-type` | select | 272×44 – 342×44 | yes (≥44) | — |
| Edit: Start date | `f-date` | date input | 167×44 – 272×44 | yes (≥44) | — |
| Edit: Time zone | `f-tz` | select | 167×44 – 272×44 | yes (≥44) | — |
| Edit: Starts | `f-start` | time input | 167×44 – 272×44 | yes (≥44) | — |
| Edit: Ends | `f-end` | time input | 167×44 – 272×44 | yes (≥44) | — |
| Edit: Place name | `f-place` | text input | 272×44 – 342×44 | yes (≥44) | — |
| Edit: Cancel | `edit-cancel` | close without saving | 141×44 – 176×44 | yes (≥44) | — |
| Edit: Save changes | `edit-save` | save event | 139×44 – 174×44 | yes (≥44) | — |
| Add dates: Date 1 | `f-d1` | date input | 342×44 | yes (≥44) | — |
| Add dates: Cancel | `dates-cancel` | close | 176×44 | yes (≥44) | — |
| Add dates: Add dates | `dates-submit` | extend_event_series | 174×44 | yes (≥44) | — |
| Cancel date: Keep date | `keep-date` | close | 176×44 | yes (≥44) | — |
| Cancel date: Cancel date | `confirm-cancel` | cancel occurrence | 174×44 | yes (≥44) | — |
| Drawer scrim | `drawer-scrim` | close drawer | 390×844 | no (≥24) | — |
| Drawer × | `drawer-close` | close drawer | 44×44 | yes (≥44) | — |
| Drawer/side nav: map | `nav-map` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: search | `nav-search` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: wand | `nav-wand` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: chat | `nav-chat` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: news | `nav-news` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer: Feed | `drawer-feed` | setActivePanel('feed') | 194×44 – 259×44 | yes (≥44) | — |
| Drawer: Events | `drawer-events` | setActivePanel('events') (PANEL_ALIASES → feed/subtab events) | 194×44 – 259×44 | yes (≥44) | — |
| Drawer: Businesses | `drawer-businesses` | setActivePanel('businesses') | 194×44 – 259×44 | yes (≥44) | — |
| Drawer: Organizations | `drawer-organizations` | setActivePanel('organizations') | 194×44 – 259×44 | yes (≥44) | — |
| Drawer: Petitions | `drawer-petitions` | setActivePanel('petitions') | 194×44 – 259×44 | yes (≥44) | — |
| Drawer: Messages | `drawer-messages` | setActivePanel('messages') (page G) | 194×44 – 259×44 | yes (≥44) | — |
| Drawer/side nav: home | `nav-home` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: folder | `nav-folder` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: gear | `nav-gear` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Call | `call` | tel: link | 103×44 – 385×44 | yes (≥44) | — |
| Add a local business | `add-business` | open the business submit form (businesses-panel.tsx:407-990) | 194×44 – 358×48 | yes (≥44) | — |
| Edit in admin (admins) | `edit-in-admin` | ClientAdminEditLink to /moderation | 110×32 | no (≥24) | — |
| Visit website | `website` | external link | 103×44 – 381×44 | yes (≥44) | — |
| Email | `email` | mailto: link | 119×44 – 381×44 | yes (≥44) | — |
| Gallery photo | `photo` | open photo full size | 112×80 | no (≥24) | — |
| Open full page | `open-page` | link to existing /s/business/[id] or /s/organization/[id] (shareable) | 246×44 – 770×44 | yes (≥44) | — |
| Create free account (prompt) | `create-account` | link to /signup | 316×44 – 870×44 | yes (≥44) | — |
| Retry | `retry` | re-run the section load | 94×44 | yes (≥44) | — |
| Add organization (admins) | `add-org` | link to /moderation?tab=organizations&org=new | 358×48 | yes (≥44) | — |
| Resource offered | `linked-resource` | link to /s/resource/[id] | 316×44 | yes (≥44) | — |
| Petitions All/Signed tab | `pet-tab` | switch petitions subtab | 132×44 – 167×44 | yes (≥44) | — |
| Sign petition | `sign` | add verified signature | 126×60 – 161×80 | yes (≥44) | — |
| Withdraw my signature | `withdraw` | withdraw (until exported) | 126×44 – 161×44 | yes (≥44) | — |
| About petition signatures | `faq` | toggle FAQ | 270×44 – 894×44 | yes (≥44) | — |
| Sign in (prompt) | `signin-prompt` | link to /login | 316×44 | yes (≥44) | — |

### D.6 Trade-offs

- + One tile per section shape, with the main action one tap from the list, as in B. Check in takes 2 taps and stays in context, as in C.
- + Search and Calendar are distinct, as the owner asked. The chips use real stored vocabularies and already-translated labels.
- + No overlays on phones apart from the admin popover. The same model works at 320 through to 1280.
- − Tiles are tall: at 320×568 about one tile fits above the fold, and an expanded business runs about 3 screens.
- − The Calendar tab exists only in Events, so the tab row appears in one section of four.
- − Details on event tiles adds little, because the header already holds the facts.
- − With today's prod data the chip rows are almost empty (see D.2).

### D.7 Decisions for the owner

1. **Calendar tab scope:** Events only (D), or also a "dated" view elsewhere? Businesses and Organizations have weekly hours, not dated items; Petitions have no dates.
2. **Do chips apply in the Calendar tab too?** D keeps the chips in Search only, the literal reading of "two different tabs".
3. **Event Details content:** keep it as is (capacity + notes), or move capacity/notes into the header and drop Details from event tiles? The owner named Details, so D keeps it.
4. **"Check in" in 13 locales:** the translations must be commissioned or written before the build (ht, so, am, hmn already need native review).
5. **Empty chip rows in prod:** show the chips only when there are 2 or more values, or always (D: whenever at least 1 value exists)?

## 2. Evidence (round 1)

**Container widths** (line numbers at develop ea0814f).

| frame | today | proposed (all variants) |
|---|---|---|
| 320×568 | 320 − 2×8 shell `p-[max(0.5rem,safe-area)]` (`feed-shell.tsx:616`) − 2×16 content `p-4` (`:709`) = 272; Businesses and Organizations add their own `p-4` (`businesses-panel.tsx:394`, `organizations-panel.tsx:108`) → **240**; Events/Petitions wrap in `p-1` (`feed-panel.tsx:2262`, `:2289`) → **264** | one padding layer: **272** for every section |
| 390×844 | 342 / **310** (Businesses, Orgs) / 334 (Events, Petitions) | **342** |
| 844×390 | below `lg` (1024), so the phone layout: 844 − 16 − 32 = 796 | 796; A and C split it into list + a 320px details pane (≈ 444 list) |
| 1280×800 | 1280 − 64 `lg:p-8` (`:616`) − 256 side nav `w-64` (`:627`) − 48 `lg:p-6` (`:709`) = 912 | A and C: list ≈ 480 + 384 details pane; B: 2-column card grid |

**Heading order (fix-round finding).** Today: Events h2 (`events-panel.tsx:194`) → day group h3 (`:244`) → card h4 (`:253`, `event-card.tsx:110`); Petitions h2 (`petitions-panel.tsx:301`) → card h3 (`:113`); Businesses **h1** (`businesses-panel.tsx:403`) → row h3 (`:1046`); Organizations **h1** (`organizations-panel.tsx:116`) → row h3 (`:163`). Every variant uses: top bar **h1** "Community" (shell) → section **h2** → group **h3** (A, B: Events day groups; C: Events day groups and Businesses/Organizations distance groups) → item **h4**; details sheets use their own dialog title (h2 inside `role="dialog"`) and h3 for its parts. In A and C the h4 wraps the row button (button content stays phrasing-only).

**Live data (prod, service-role SELECT, 2026-12-19).** `assistance_events` 1 series, `event_occurrences` 26 upcoming, `event_checkins` 0, `organizations` 2 (1 community, 1 business), `business_hours` 7 rows, `business_photos` 3 (logo, cover, gallery), `org_resources` 0, `petitions` 2 approved (land_rights, infrastructure), `petition_signatures` 2. Mockup rows are invented in these shapes: `EventCardItem` (`components/feed/post-model.ts:374`), business/organization rows (`businesses-panel.tsx:1020-1060`, `organizations-panel.tsx:150-180`), petitions (`petitions-panel.tsx:61-200`). No personal data.

**Event times** are real `formatEventWhen` output (`lib/event-time.ts:193`) for an `America/New_York` venue and viewer, per locale (e.g. "Sat, Dec 19, 2:00 – 4:00 PM EST"; Arabic "… غرينتش-5"). Distance labels are real `distanceBucketLabel(bucketForKm())` output. Signature counts use `SIGNATURES_OF_TARGET` (`i18n-feed-petitions.ts:684`). The day tiles ("Sat 19") are drawn in English in every locale; the build formats them with `dateTimeFormat` (`event-time.ts:51`).

**Longest locale.** I summed the rendered keys of `i18n-event-member`, `i18n-event-forms`, `i18n-feed-petitions`, `i18n-feed-organizations`, `i18n-feed-businesses`, `i18n-feed-chrome` and `i18n-share` for all 14 locales: hmn 3,548, tl 3,443, fr 3,415, so 3,395, pt 3,162, es 3,159, ru 3,089, vi 2,896, ht 2,669, en 2,661, ar 2,448, am 1,849, ko 1,328, zh 915. Hmong (`hmn`) is the longest; its frames use the hmn strings verbatim, and the RTL frames use `ar`.

**Strings with no dictionary key yet** (drawn in English): "Community" top-bar title, Search, All (filter), Details, Read more, Filter, Sort / Nearest first / A–Z, Clear, Show results, Open full page, Choose a day, Edit in admin label (admin surface), Sign in.

## 3. Variants

All three keep the current section content and data, add no route, panel or data field, and use the existing public pages `/s/business/[id]` and `/s/organization/[id]` for sharing.

- **A — One list template.** An in-panel section switcher (Events · Businesses · Organizations · Petitions) sits under the top bar with a search field and filter chips. Every section uses the same row: leading tile, title, two meta lines, a chevron, and an action strip only when the item has a direct action (check-in, sign). Tapping a row opens its details in the bottom sheet; on landscape and desktop the details fill a side pane instead. *Structural idea: one learnable template, section switching inside the panel.*
- **B — Section-specific cards.** No switcher: sections open from the ☰ drawer only, as the community round decided. A sticky search field plus a Filter button that opens a filter + sort sheet. Each section has its own card: Events lead with a date block and a full-width check-in, Businesses with a cover photo, open-now pill and Call, Organizations with Call / Website, Petitions with a large signature count and an inline Sign. Details open in a sheet; desktop shows a 2-column grid. *Structural idea: the card is shaped by each section's main task.*
- **C — Agenda first + directory.** Events get a sticky day strip and an agenda grouped by day. Businesses and Organizations are a directory grouped by distance. Rows expand in place (disclosure) to show details; check-in is an inline step inside the expanded event. The admin dialogs (edit, add dates, cancel date) replace the panel body with an in-panel view that has a Back button and a pinned footer. Search sits behind a button by the heading. Landscape and desktop use list + details pane. *Structural idea: time and place are the navigation; no overlays on phones except the admin menu.*

## 4. Control placement

Sizes are measured in the rendered frames (min–max across all frames). Every sheet is the `bottom-sheet.tsx` pattern: the handle is a button that cycles half ↔ full, so each drag has a tap alternative.

### Variant A

| element | `data-control` | action | size WxH px (min–max) | primary? | tap alternative to drag |
|---|---|---|---|---|---|
| Top bar ☰ | `shell-menu` | open navigation drawer | 44×44 | yes (≥44) | — |
| Top bar avatar | `shell-avatar` | open account menu (shell B) | 44×44 | yes (≥44) | — |
| Section switcher: Events | `seg-events` | setActivePanel('events') | 90×44 – 124×44 | yes (≥44) | — |
| Section switcher: Businesses | `seg-businesses` | setActivePanel('businesses') | 121×44 – 133×44 | yes (≥44) | — |
| Section switcher: Organizations | `seg-organizations` | setActivePanel('organizations') | 102×44 – 152×44 | yes (≥44) | — |
| Section switcher: Petitions | `seg-petitions` | setActivePanel('petitions') | 91×44 – 106×44 | yes (≥44) | — |
| Search field | `search` | client-side filter of the loaded list (name, description, city) | 288×44 – 944×44 | yes (≥44) | — |
| Filter chip | `filter` | client-side filter (event type / walk-in, business category, org type, petition All/Signed) | 41×36 – 185×36 | no (≥24) | — |
| List row | `open-item` | open details sheet (phone) / select into the details pane (landscape, desktop) | 214×66 – 510×180 | yes (≥44) | — |
| Check-in button | `checkin` | open check-in (computeCheckinButton label) | 88×44 – 181×44 | yes (≥44) | — |
| Top bar Sign in | `shell-signin` | link to /login | 71×44 | yes (≥44) | — |
| Event ⋯ (org/platform admins) | `event-menu` | open event admin menu (event-card-admin-menu.tsx) | 44×44 | yes (≥44) | — |
| Sheet scrim | `sheet-scrim` | close sheet | 320×568 – 390×844 | no (≥24) | — |
| Sheet handle (button) | `sheet-handle` | cycle half ↔ full | 320×44 – 390×44 | yes (≥44) | tap cycles half ↔ full; drag also works |
| Sheet × | `sheet-close` | close sheet | 44×44 | yes (≥44) | — |
| Details: check-in button | `detail-checkin` | open check-in | 287×44 – 374×44 | yes (≥44) | — |
| Household − | `hh-minus` | household size − 1 (min 1) | 44×44 | yes (≥44) | — |
| Household + | `hh-plus` | household size + 1 (max 20) | 44×44 | yes (≥44) | — |
| Check in anonymously | `anon` | toggle anonymous check-in | 288×52 – 358×68 | yes (≥44) | — |
| Check-in submit | `checkin-submit` | submit check-in RPC | 304×48 – 374×48 | yes (≥44) | — |
| Check-in success: Close | `checkin-done` | close sheet, report result | 374×44 | yes (≥44) | — |
| Guest banner: Create free account | `shell-guest-signup` | link to /signup | 117×32 | no (≥24) | — |
| Check-in guest: Create free account | `checkin-create` | link to /signup | 332×44 | yes (≥44) | — |
| Check-in logged out: Sign in | `checkin-signin` | link to /login | 332×44 | yes (≥44) | — |
| Menu: Edit event | `menu-edit` | open edit dialog | 358×48 | yes (≥44) | — |
| Menu: Add dates | `menu-add-dates` | open add-dates dialog | 358×48 | yes (≥44) | — |
| Menu: Cancel date | `menu-cancel-date` | open cancel-date confirm | 358×48 | yes (≥44) | — |
| Menu: Edit in admin | `menu-edit-admin` | ClientAdminEditLink to /moderation | 358×48 | yes (≥44) | — |
| Edit: Title | `f-title` | text input | 288×44 – 358×44 | yes (≥44) | — |
| Edit: Event type | `f-type` | select | 288×44 – 358×44 | yes (≥44) | — |
| Edit: Start date | `f-date` | date input | 175×44 – 288×44 | yes (≥44) | — |
| Edit: Time zone | `f-tz` | select | 175×44 – 288×44 | yes (≥44) | — |
| Edit: Starts | `f-start` | time input | 175×44 – 288×44 | yes (≥44) | — |
| Edit: Ends | `f-end` | time input | 175×44 – 288×44 | yes (≥44) | — |
| Edit: Place name | `f-place` | text input | 288×44 – 358×44 | yes (≥44) | — |
| Edit: Cancel | `edit-cancel` | close without saving | 149×44 – 184×44 | yes (≥44) | — |
| Edit: Save changes | `edit-save` | save event | 147×44 – 182×44 | yes (≥44) | — |
| Add dates: Date 1 | `f-d1` | date input | 358×44 | yes (≥44) | — |
| Add dates: Cancel | `dates-cancel` | close | 184×44 | yes (≥44) | — |
| Add dates: Add dates | `dates-submit` | extend_event_series | 182×44 | yes (≥44) | — |
| Cancel date: Keep date | `keep-date` | close | 184×44 | yes (≥44) | — |
| Cancel date: Cancel date | `confirm-cancel` | cancel occurrence | 182×44 | yes (≥44) | — |
| Add a local business | `add-business` | open the business submit form (businesses-panel.tsx:407-990) | 194×44 – 358×48 | yes (≥44) | — |
| Edit in admin (admins) | `edit-in-admin` | ClientAdminEditLink to /moderation | 110×32 | no (≥24) | — |
| Call | `call` | tel: link | 140×44 – 175×44 | yes (≥44) | — |
| Visit website | `website` | external link | 140×44 – 175×44 | yes (≥44) | — |
| Email | `email` | mailto: link | 140×44 – 175×44 | yes (≥44) | — |
| Gallery photo | `photo` | open photo full size | 112×80 | no (≥24) | — |
| Open full page | `open-page` | link to existing /s/business/[id] or /s/organization/[id] (shareable) | 287×44 – 358×44 | yes (≥44) | — |
| Create free account (prompt) | `create-account` | link to /signup | 316×44 – 502×44 | yes (≥44) | — |
| Retry | `retry` | re-run the section load | 94×44 | yes (≥44) | — |
| Add organization (admins) | `add-org` | link to /moderation?tab=organizations&org=new | 358×48 | yes (≥44) | — |
| Resource offered | `linked-resource` | link to /s/resource/[id] | 358×44 | yes (≥44) | — |
| Sign petition | `sign` | add verified signature | 254×44 – 358×44 | yes (≥44) | — |
| Withdraw my signature | `withdraw` | withdraw (until exported) | 170×44 – 172×44 | yes (≥44) | — |
| About petition signatures | `faq` | toggle FAQ | 270×44 – 526×44 | yes (≥44) | — |
| Sign in (prompt) | `signin-prompt` | link to /login | 316×44 | yes (≥44) | — |
| Drawer/side nav: map | `nav-map` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: search | `nav-search` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: wand | `nav-wand` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: chat | `nav-chat` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: news | `nav-news` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: home | `nav-home` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: folder | `nav-folder` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: gear | `nav-gear` | setActivePanel(…) | 239×48 | yes (≥44) | — |

### Variant B

| element | `data-control` | action | size WxH px (min–max) | primary? | tap alternative to drag |
|---|---|---|---|---|---|
| Top bar ☰ | `shell-menu` | open navigation drawer | 44×44 | yes (≥44) | — |
| Top bar avatar | `shell-avatar` | open account menu (shell B) | 44×44 | yes (≥44) | — |
| Search field | `search` | client-side filter of the loaded list (name, description, city) | 236×44 – 892×44 | yes (≥44) | — |
| Filter button | `filters` | open filter + sort sheet | 44×44 | yes (≥44) | — |
| Event card: Details | `event-details` | open event details sheet | 116×44 – 201×44 | yes (≥44) | — |
| Check-in button | `checkin` | open check-in (computeCheckinButton label) | 130×44 – 215×44 | yes (≥44) | — |
| Top bar Sign in | `shell-signin` | link to /login | 71×44 | yes (≥44) | — |
| Event ⋯ (org/platform admins) | `event-menu` | open event admin menu (event-card-admin-menu.tsx) | 44×44 | yes (≥44) | — |
| Sheet scrim | `sheet-scrim` | close sheet | 320×568 – 390×844 | no (≥24) | — |
| Sheet handle (button) | `sheet-handle` | cycle half ↔ full | 320×44 – 390×44 | yes (≥44) | tap cycles half ↔ full; drag also works |
| Sheet × | `sheet-close` | close sheet | 44×44 | yes (≥44) | — |
| Details: check-in button | `detail-checkin` | open check-in | 374×44 | yes (≥44) | — |
| Household − | `hh-minus` | household size − 1 (min 1) | 44×44 | yes (≥44) | — |
| Household + | `hh-plus` | household size + 1 (max 20) | 44×44 | yes (≥44) | — |
| Check in anonymously | `anon` | toggle anonymous check-in | 288×52 – 358×68 | yes (≥44) | — |
| Check-in submit | `checkin-submit` | submit check-in RPC | 304×48 – 374×48 | yes (≥44) | — |
| Check-in success: Close | `checkin-done` | close sheet, report result | 374×44 | yes (≥44) | — |
| Guest banner: Create free account | `shell-guest-signup` | link to /signup | 117×32 | no (≥24) | — |
| Check-in guest: Create free account | `checkin-create` | link to /signup | 332×44 | yes (≥44) | — |
| Check-in logged out: Sign in | `checkin-signin` | link to /login | 332×44 | yes (≥44) | — |
| Menu: Edit event | `menu-edit` | open edit dialog | 358×48 | yes (≥44) | — |
| Menu: Add dates | `menu-add-dates` | open add-dates dialog | 358×48 | yes (≥44) | — |
| Menu: Cancel date | `menu-cancel-date` | open cancel-date confirm | 358×48 | yes (≥44) | — |
| Menu: Edit in admin | `menu-edit-admin` | ClientAdminEditLink to /moderation | 358×48 | yes (≥44) | — |
| Edit: Title | `f-title` | text input | 288×44 – 358×44 | yes (≥44) | — |
| Edit: Event type | `f-type` | select | 288×44 – 358×44 | yes (≥44) | — |
| Edit: Start date | `f-date` | date input | 175×44 – 288×44 | yes (≥44) | — |
| Edit: Time zone | `f-tz` | select | 175×44 – 288×44 | yes (≥44) | — |
| Edit: Starts | `f-start` | time input | 175×44 – 288×44 | yes (≥44) | — |
| Edit: Ends | `f-end` | time input | 175×44 – 288×44 | yes (≥44) | — |
| Edit: Place name | `f-place` | text input | 288×44 – 358×44 | yes (≥44) | — |
| Edit: Cancel | `edit-cancel` | close without saving | 149×44 – 184×44 | yes (≥44) | — |
| Edit: Save changes | `edit-save` | save event | 147×44 – 182×44 | yes (≥44) | — |
| Add dates: Date 1 | `f-d1` | date input | 358×44 | yes (≥44) | — |
| Add dates: Cancel | `dates-cancel` | close | 184×44 | yes (≥44) | — |
| Add dates: Add dates | `dates-submit` | extend_event_series | 182×44 | yes (≥44) | — |
| Cancel date: Keep date | `keep-date` | close | 184×44 | yes (≥44) | — |
| Cancel date: Cancel date | `confirm-cancel` | cancel occurrence | 182×44 | yes (≥44) | — |
| Call | `call` | tel: link | 103×44 – 208×44 | yes (≥44) | — |
| Business card: Details | `biz-details` | open business details sheet | 123×44 – 208×44 | yes (≥44) | — |
| Add a local business | `add-business` | open the business submit form (businesses-panel.tsx:407-990) | 194×44 – 358×48 | yes (≥44) | — |
| Edit in admin (admins) | `edit-in-admin` | ClientAdminEditLink to /moderation | 110×32 | no (≥24) | — |
| Visit website | `website` | external link | 103×44 – 175×44 | yes (≥44) | — |
| Email | `email` | mailto: link | 140×44 – 175×44 | yes (≥44) | — |
| Gallery photo | `photo` | open photo full size | 112×80 | no (≥24) | — |
| Open full page | `open-page` | link to existing /s/business/[id] or /s/organization/[id] (shareable) | 288×44 – 358×44 | yes (≥44) | — |
| Create free account (prompt) | `create-account` | link to /signup | 316×44 – 870×44 | yes (≥44) | — |
| Retry | `retry` | re-run the section load | 94×44 | yes (≥44) | — |
| Organization card: Details | `org-details` | open organization details sheet | 103×44 – 158×44 | yes (≥44) | — |
| Add organization (admins) | `add-org` | link to /moderation?tab=organizations&org=new | 358×48 | yes (≥44) | — |
| Resource offered | `linked-resource` | link to /s/resource/[id] | 358×44 | yes (≥44) | — |
| Petitions All/Signed tab | `pet-tab` | switch petitions subtab | 132×44 – 167×44 | yes (≥44) | — |
| Sign petition | `sign` | add verified signature | 246×44 – 358×44 | yes (≥44) | — |
| Petition card: Read more | `pet-details` | open petition sheet | 72×44 | yes (≥44) | — |
| Withdraw my signature | `withdraw` | withdraw (until exported) | 178×44 – 180×44 | yes (≥44) | — |
| About petition signatures | `faq` | toggle FAQ | 270×44 – 894×44 | yes (≥44) | — |
| Sign in (prompt) | `signin-prompt` | link to /login | 316×44 | yes (≥44) | — |
| Drawer scrim | `drawer-scrim` | close drawer | 390×844 | no (≥24) | — |
| Drawer × | `drawer-close` | close drawer | 44×44 | yes (≥44) | — |
| Drawer/side nav: map | `nav-map` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: search | `nav-search` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: wand | `nav-wand` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: chat | `nav-chat` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: news | `nav-news` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer: Feed | `drawer-feed` | setActivePanel('feed') | 194×44 – 259×44 | yes (≥44) | — |
| Drawer: Events | `drawer-events` | setActivePanel('events') (PANEL_ALIASES → feed/subtab events) | 194×44 – 259×44 | yes (≥44) | — |
| Drawer: Businesses | `drawer-businesses` | setActivePanel('businesses') | 194×44 – 259×44 | yes (≥44) | — |
| Drawer: Organizations | `drawer-organizations` | setActivePanel('organizations') | 194×44 – 259×44 | yes (≥44) | — |
| Drawer: Petitions | `drawer-petitions` | setActivePanel('petitions') | 194×44 – 259×44 | yes (≥44) | — |
| Drawer: Messages | `drawer-messages` | setActivePanel('messages') (page G) | 194×44 – 259×44 | yes (≥44) | — |
| Drawer/side nav: home | `nav-home` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: folder | `nav-folder` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer/side nav: gear | `nav-gear` | setActivePanel(…) | 239×48 – 304×48 | yes (≥44) | — |
| Filter chip | `filter` | client-side filter (event type / walk-in, business category, org type, petition All/Signed) | 41×36 – 123×36 | no (≥24) | — |
| Sort option | `sort` | nearest first (today) or A–Z | 358×44 | yes (≥44) | — |
| Filter sheet: Clear | `filters-clear` | reset filters | 184×44 | yes (≥44) | — |
| Filter sheet: Show results | `filters-apply` | apply + close sheet | 182×44 | yes (≥44) | — |

### Variant C

| element | `data-control` | action | size WxH px (min–max) | primary? | tap alternative to drag |
|---|---|---|---|---|---|
| Top bar ☰ | `shell-menu` | open navigation drawer | 44×44 | yes (≥44) | — |
| Top bar avatar | `shell-avatar` | open account menu (shell B) | 44×44 | yes (≥44) | — |
| Day strip day | `day` | scroll the agenda to that day | 48×56 | yes (≥44) | — |
| Search button | `search-toggle` | reveal the search field in place | 44×44 | yes (≥44) | — |
| Agenda row (disclosure) | `agenda-item` | expand/collapse event in place | 270×88 – 526×152 | yes (≥44) | — |
| Top bar Sign in | `shell-signin` | link to /login | 71×44 | yes (≥44) | — |
| Event ⋯ (org/platform admins) | `event-menu` | open event admin menu (event-card-admin-menu.tsx) | 44×44 | yes (≥44) | — |
| Check-in button | `checkin` | open check-in (computeCheckinButton label) | 316×44 | yes (≥44) | — |
| Household − | `hh-minus` | household size − 1 (min 1) | 44×44 | yes (≥44) | — |
| Household + | `hh-plus` | household size + 1 (max 20) | 44×44 | yes (≥44) | — |
| Check in anonymously | `anon` | toggle anonymous check-in | 220×52 – 290×100 | yes (≥44) | — |
| Inline check-in: Cancel | `checkin-cancel` | collapse the check-in step | 107×44 – 142×44 | yes (≥44) | — |
| Check-in submit | `checkin-submit` | submit check-in RPC | 105×44 – 140×44 | yes (≥44) | — |
| Guest banner: Create free account | `shell-guest-signup` | link to /signup | 117×32 | no (≥24) | — |
| Check-in guest: Create free account | `checkin-create` | link to /signup | 264×44 | yes (≥44) | — |
| Check-in logged out: Sign in | `checkin-signin` | link to /login | 264×44 | yes (≥44) | — |
| Menu backdrop | `menu-scrim` | close menu | 390×844 | no (≥24) | — |
| Menu: Edit event | `menu-edit` | open edit dialog | 230×48 | yes (≥44) | — |
| Menu: Add dates | `menu-add-dates` | open add-dates dialog | 230×48 | yes (≥44) | — |
| Menu: Cancel date | `menu-cancel-date` | open cancel-date confirm | 230×48 | yes (≥44) | — |
| Menu: Edit in admin | `menu-edit-admin` | ClientAdminEditLink to /moderation | 230×48 | yes (≥44) | — |
| In-panel view: Back | `view-back` | return to the agenda | 162×44 | yes (≥44) | — |
| Edit: Title | `f-title` | text input | 272×44 – 342×44 | yes (≥44) | — |
| Edit: Event type | `f-type` | select | 272×44 – 342×44 | yes (≥44) | — |
| Edit: Start date | `f-date` | date input | 167×44 – 272×44 | yes (≥44) | — |
| Edit: Time zone | `f-tz` | select | 167×44 – 272×44 | yes (≥44) | — |
| Edit: Starts | `f-start` | time input | 167×44 – 272×44 | yes (≥44) | — |
| Edit: Ends | `f-end` | time input | 167×44 – 272×44 | yes (≥44) | — |
| Edit: Place name | `f-place` | text input | 272×44 – 342×44 | yes (≥44) | — |
| Edit: Cancel | `edit-cancel` | close without saving | 141×44 – 176×44 | yes (≥44) | — |
| Edit: Save changes | `edit-save` | save event | 139×44 – 174×44 | yes (≥44) | — |
| Add dates: Date 1 | `f-d1` | date input | 342×44 | yes (≥44) | — |
| Add dates: Cancel | `dates-cancel` | close | 176×44 | yes (≥44) | — |
| Add dates: Add dates | `dates-submit` | extend_event_series | 174×44 | yes (≥44) | — |
| Cancel date: Keep date | `keep-date` | close | 176×44 | yes (≥44) | — |
| Cancel date: Cancel date | `confirm-cancel` | cancel occurrence | 174×44 | yes (≥44) | — |
| Directory row (disclosure) | `dir-item` | expand/collapse business or organization in place | 270×68 – 526×112 | yes (≥44) | — |
| Add a local business | `add-business` | open the business submit form (businesses-panel.tsx:407-990) | 194×44 – 358×48 | yes (≥44) | — |
| Edit in admin (admins) | `edit-in-admin` | ClientAdminEditLink to /moderation | 110×32 | no (≥24) | — |
| Call | `call` | tel: link | 119×44 – 172×44 | yes (≥44) | — |
| Visit website | `website` | external link | 119×44 – 172×44 | yes (≥44) | — |
| Email | `email` | mailto: link | 119×44 – 172×44 | yes (≥44) | — |
| Gallery photo | `photo` | open photo full size | 112×80 | no (≥24) | — |
| Open full page | `open-page` | link to existing /s/business/[id] or /s/organization/[id] (shareable) | 246×44 – 351×44 | yes (≥44) | — |
| Create free account (prompt) | `create-account` | link to /signup | 316×44 – 502×44 | yes (≥44) | — |
| Retry | `retry` | re-run the section load | 94×44 | yes (≥44) | — |
| Add organization (admins) | `add-org` | link to /moderation?tab=organizations&org=new | 358×48 | yes (≥44) | — |
| Resource offered | `linked-resource` | link to /s/resource/[id] | 316×44 | yes (≥44) | — |
| Petitions All/Signed tab | `pet-tab` | switch petitions subtab | 132×44 – 167×44 | yes (≥44) | — |
| Petition row (disclosure) | `pet-item` | expand/collapse petition in place | 270×69 – 526×113 | yes (≥44) | — |
| Sign petition | `sign` | add verified signature | 246×44 – 316×44 | yes (≥44) | — |
| Withdraw my signature | `withdraw` | withdraw (until exported) | 178×44 – 180×44 | yes (≥44) | — |
| About petition signatures | `faq` | toggle FAQ | 270×44 – 526×44 | yes (≥44) | — |
| Sign in (prompt) | `signin-prompt` | link to /login | 316×44 | yes (≥44) | — |
| Details: check-in button | `detail-checkin` | open check-in | 287×44 – 351×44 | yes (≥44) | — |
| Drawer/side nav: map | `nav-map` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: search | `nav-search` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: wand | `nav-wand` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: chat | `nav-chat` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: news | `nav-news` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: home | `nav-home` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: folder | `nav-folder` | setActivePanel(…) | 239×48 | yes (≥44) | — |
| Drawer/side nav: gear | `nav-gear` | setActivePanel(…) | 239×48 | yes (≥44) | — |

## 5. Capability coverage (before → after)

| capability today (file:line) | A | B | C |
|---|---|---|---|
| Event check-in / "I'm here" / "Check in early" (= attend/RSVP for registration events) (`event-card.tsx:258-276`, `lib/i18n-event-forms.ts:3220`) | row action strip + details sheet button → check-in sheet | full-width card button → check-in sheet | inline step in the expanded agenda item (sheet on landscape/desktop) |
| Check-in sheet: household −/+ (1–20), anonymous + hint, submit, success, guest prompt (`checkin-sheet.tsx:146-306`) | bottom sheet (fit; full at 568 high) | bottom sheet | inline panel |
| Event ⋯ admin menu: Edit event, Add dates, Cancel date, Edit in admin (`event-card-admin-menu.tsx:95-120`, `event-card-menu.ts`) | ⋯ on row → sheet menu; dialogs as full sheets | ⋯ on card → sheet menu; dialogs as full sheets | ⋯ on agenda row → popover menu; dialogs as in-panel views |
| Event facts: type, walk-in, extra date, org name, when + venue time, place + distance, capacity, notes (`event-card.tsx:170-255`) | row (when, place, badges) + sheet (all) | card (all but capacity/notes) + sheet | expanded row (all) |
| Today / This week / Later grouping, deep-link focus + highlight (`events-panel.tsx:60-64`, `:97-170`) | kept (h3 groups; selected row ring) | kept | kept + day strip |
| Business list row → public page, logo, name, description, city, distance (`businesses-panel.tsx:1020-1060`) | row → sheet; "Open full page" | card → sheet; "Open full page" | directory row → expands; "Open full page" |
| Business contact (website, call, email), static map, hours, gallery photos, services, features, socials (`app/(social)/s/business/[id]/page.tsx:300-480`) | details sheet / pane (socials stay on the full page) | sheet + Call on card | expanded row |
| Add a local business form + guest create-account prompt (`businesses-panel.tsx:407-990`, `:422`) | pinned bottom button / header button wide | same | same |
| Edit in admin (business, organization rows) (`businesses-panel.tsx:1062`, `organizations-panel.tsx:183`) | link under row | link under card | link under row |
| Organization type, contact, map, resources offered (`organizations-panel.tsx:145-180`, `app/(social)/s/organization/[id]/page.tsx:260-410`) | details sheet | Call/Website on card + sheet | expanded row |
| Add organization (admins) (`organizations-panel.tsx:118-128`) | pinned button | pinned button | pinned button |
| Petition: category, title, summary, count of target + progress, Sign, Signed, Withdraw, signatures final, signing as, retention notice (`petitions-panel.tsx:100-200`) | row + action strip; sheet for full text | card with inline Sign; sheet | expanded row with Sign |
| Petitions All / Signed tabs (`petitions-panel.tsx:305-345`) | filter chips | tab pair | tab pair |
| About petition signatures FAQ (`petitions-panel.tsx:347-370`) | below list + in sheet | below list | below list, open in details |
| Guest / logged-out prompts (`petitions-panel.tsx:372-381`, `checkin-sheet.tsx:187-200`, `businesses-panel.tsx:422`) | same rules | same rules | same rules |
| Loading / error + retry / empty (`events-panel.tsx:205-240`, `businesses-panel.tsx:1003-1020`, `organizations-panel.tsx:130-145`, `petitions-panel.tsx:265-300`) | drawn | drawn | drawn |
| Search and filters | **today none** (businesses/orgs sorted nearest-first, events by day group) → search + chips (client-side, loaded rows) | search + filter/sort sheet | search behind a button + day strip |

**Asked-for items that do not exist today** (so no variant draws them — drawing them would be a placeholder): add-to-calendar, share for events, a "View on map" link from these sections, and a separate RSVP (early check-in is the closest). Sharing exists for businesses and organizations through their public pages, which every variant links as "Open full page".

## 6. Reflow at 320

Every frame at 320×568 fits with no horizontal scroll (see the self-check). Rows that are wider than the screen scroll inside their own container: the A section switcher and filter chips, and the C day strip. Long Hmong strings wrap; nothing is truncated except the single-line top-bar title. No map canvas is drawn here; the static map is an image that scales to its column.

## 7. Self-check (Playwright, chromium, `file://`, exact viewport, DPR 1)

Overflow: `scrollWidth ≤ clientWidth`. Targets: `getBoundingClientRect()` of every `[data-control]`, primary ≥ 44×44, others ≥ 24×24 (controls scrolled out of a horizontal scroller are skipped). Contrast: every text node's computed colour against the composited nearest opaque background from the compiled `feed.css` (4.5:1, or 3:1 for large text). Overlaps: visible controls overlapping each other (scrims excluded).

| variant | frames | overflow pass/fail | targets pass/fail | contrast pass/fail | overlapping visible controls |
|---|---|---|---|---|---|
| A | 40 | 40/0 | 842/0 | 1733/0 | 0 |
| C | 40 | 40/0 | 500/0 | 1345/0 | 0 |
| B | 42 | 42/0 | 650/0 | 1804/0 | 0 |
| D | 56 | 56/0 | 796/0 | 2394/0 | 0 |

Round 2 (D): every run passed (56 frames). Layout fixes along the way: the grid now uses `minmax(0,1fr)`, because an expanded business tile was being clipped by its photo strip. The check was tightened to fail any control clipped by `main`, which the original document-level overflow check missed. Scroll-to-day was given an offset under the sticky strip. Tab underlines now use an indicator span. Round 1: the first run failed 8 targets (the anonymous checkbox and the sort radios measured 24×24 while marked primary) and showed 2 overlaps (C's admin popover over agenda rows). The fix moved `data-control` to the 44px label and gave the popover a click-outside backdrop. The second run is the table above.

## 8. Trade-offs

**A — One list template**
- + Fastest to learn: one row shape, one place for search and filters; one tap switches sections without opening the drawer.
- + Details in the same sheet everywhere; landscape/desktop show list + details together.
- − The sticky switcher + search + chips take ≈ 150px; at 320×568 only one event fits above the fold.
- − Duplicates the drawer's section list (the community round put sections in the drawer only).
- − Rows show less per item (businesses need a tap for Call).

**B — Section-specific cards**
- + The main action is on the card: Call, check-in, Sign happen without opening anything.
- + The most room for the list: only a 60px search bar is sticky; section switching stays in the drawer, consistent with community C.
- − Four card designs to build and keep consistent; cards are tall (two businesses per 390 screen).
- − Filters sit one tap behind the Filter button.
- − The cover band shows a gradient when a business has no cover photo (prod: 1 of 1 has one).

**C — Agenda first + directory**
- + The day strip answers "what's on today/this weekend" in one tap; grouping by distance answers "what's near me".
- + No overlays on phones: check-in and details expand in place, so context stays visible; admin edits are a full in-panel view with a pinned Save.
- − Expanded rows get long; a check-in step pushes later events down.
- − Directory rows show the least before expansion; there are no quick actions on collapsed rows.
- − The day strip is only useful for Events; with one series today (26 dates) most days are empty.

## 9. Recommendation

**B — section-specific cards.** Each section's main task (check in, call, sign) is one tap from the list, with nothing to open first. B leaves the most screen for content at 320×568. It also keeps the drawer as the only section switcher, which matches the community decision the owner already approved. It reuses `bottom-sheet.tsx` for details, check-in and the admin dialogs, so check-in, filters and edits all behave the same way. The cost is building four card components. Most of that already exists: `event-card.tsx` is the event card, and the business and organization cards add only the contact buttons from the public pages.
