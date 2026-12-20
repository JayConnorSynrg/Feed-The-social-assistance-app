# Community sections — Events, Businesses, Organizations, Petitions (approval page F)

Owner goal: "the full app needs to be able to be used by the use on almost any phone with any size screen." This page decides how a member on a 320px phone finds, filters and acts on items in the four Community list sections, and how the check-in sheet and the event admin dialogs behave. Messages is page G and is not covered here.

Open `index.html` to compare the three side by side (Events list and check-in at 390×844), or `variant-a.html`, `variant-b.html`, `variant-c.html` for every frame and state. Each caption links to a single frame (`?frame=<id>`). Frames are built with DOM APIs (`DOMParser` + `iframe.srcdoc`); `document.write` is not used.

Fixed inputs these variants fit: shell B (top bar + ☰ drawer, 256px side nav from 1024px; `docs/design/mobile/shell/README.md`), community C (sections open from the ☰ drawer; `docs/design/mobile/community/README.md`, `feed-shell.tsx:210-218`), map A (`components/ui/bottom-sheet.tsx` with a handle button, reused here for sheets).

## 1. Rounds

| round | date | commit | variants | owner choice |
|---|---|---|---|---|
| 1 | 2026-12-19 | 098ee21 | A one list template + section switcher · B section-specific cards + filter sheet · C agenda-first events + expanding directory | pending |

## 2. Evidence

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

The first run failed 8 targets (the anonymous checkbox and the sort radios measured 24×24 while marked primary) and showed 2 overlaps (C's admin popover over agenda rows). The fix moved `data-control` to the 44px label and gave the popover a click-outside backdrop. The second run is the table above.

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
