# Resource Map — phone-first mockups

Approval page C, slug `map`. Panel: `apps/web/src/components/panels/map-panel.tsx` (single page at `/`, `MapPanel` rendered by `PanelRenderer`). These designs replace the interim phone layout shipped in #260.

Owner goal: *"right now its impossible to look at resources on the map."*

Open `index.html` (three directions side by side at 390×844), then `variant-a.html`, `variant-b.html`, `variant-c.html` for every frame and state. Each frame caption links to `?frame=<id>`, which renders that one frame full-window. Screenshots are in `screens/`.

## 1. Rounds

| Round | Date | Commit | Variants | Owner choice |
|---|---|---|---|---|
| 1 | 2026-12-19 | 29c3bbd | A sheet · B toggle + carousel · C list-first | **A with B's Map/List tab switch** (owner, 2026-12-19): full-screen map + three-state sheet for details/filters/reports, plus a Map/List tab switch where List shows the full nearest-first list. App navigation follows shell variant B (top bar + drawer), not the bottom bar drawn in these frames. |

## 2. Evidence

All paths relative to `apps/web/src/` at base `298412b`.

### Container widths

| Frame | Derivation | Map/body slot |
|---|---|---|
| 390×844 today (#260) | shell `p-4` (feed-shell.tsx:746) → card 390−32 = 358; `max-md:px-2` (:781) → 342; region `max-md:p-2` + 1px border (:787) → **324 × ~658** | 324 wide |
| 320×568 today | 320 − 32 − 16 − 16 − 2 = **254**; card `h-[calc(100dvh-6rem)]` (:750) = 472 − TopNav `h-16` (:184) − 8 − 18 = **~382** tall (guest banner −36 → ~346) | 254 × 382 |
| 844×390 today | ≥ md, so the desktop layout: `md:p-8` (:746) → 780; rail `w-24` (:324) → 684; `px-6` (:781) → 636; region `p-6` + border (:787) → 586; list `w-64` + `gap-4` (map-panel.tsx root row) → **map ≈ 314 wide**; card height `max(400px, 100vh−250px)` (:750) = 400 > 390 viewport | 314 × ~262, card taller than screen |
| 1280×800 | 1280 − 64 (`md:p-8`) = 1216 (`max-w-7xl` = 1280 not reached); − 96 rail − 48 − 50 = **1022**; height 800 − 250 = 550 − 64 − 24 − 50 = **412** | 1022 × 412 |
| **Proposed phone (all variants)** | keep `p-4` card and `h-[calc(100dvh-6rem)]`; the map region drops its inner padding on phones (`max-md:p-0`, no border): 390 − 32 = **358 × 684**; 320 → **288 × 408** (guest: 372) | +34 px wide at 390, +34 at 320 |
| **Proposed landscape phone** | new `[@media(max-height:500px)]` rule: shell `p-2`, card `h-dvh − 1rem` = 374, rail icon-only (`min-h-10` items, labels as `aria-label`), TopNav kept: 844 − 16 − 96 = **732 × 310** | map 392 (A), full width (B), 351 (C) |
| Bottom nav | `fixed bottom-0 … md:hidden … safe-area-pb` (:496), items `min-w-[60px]` (:506); card bottom at 844 − 96 + 16 = 764 sits above it | unchanged |

Tokens: `--color-brand: #4a5d23` (globals.css:137, present in compiled `feed.css`), `viewportFit: 'cover'` (app/layout.tsx:53), wheat background `/images/wheat-field-bg.jpg`.

### Locale length (Phase 3)

Only two map-panel strings are dictionary-backed — `lib/i18n-map-member.ts` (`focusNotOnMap`, `filterCategories`) — plus the 25 category labels in `lib/i18n-resource-categories.ts`. Summed characters per locale:

| en | es | ht | vi | ar | zh | so | fr | pt | ru | ko | tl | am | **hmn** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 362 | 459 | 338 | 386 | 319 | 108 | 433 | 429 | 416 | 415 | 145 | 472 | 254 | **521** |

Longest: **hmn** (521). The `hmn` frame shows those strings verbatim in the filter list (e.g. *Kev puas siab puas ntsws*, *Kev thauj mus los*); the `rtl-ar` frame shows `ar` strings verbatim (chips, filter label, `focusNotOnMap`). Every other string on the map is hard-coded English in the code today (see Findings), so those frames show it in English, as the app would.

### Map imagery

`map-canvas.jpg` is a crop of a production screenshot of the real Mapbox map (`shots/map-768x1024-chromium.png`, 2026-12-18) with the baked-in markers painted out. No Mapbox call is made. Markers, the user dot and pins are drawn by the mockup on top. The canvas is a regional zoom; the designed default is the user's town.

## 3. Variants

All three keep FeedShell, the TopNav and the bottom nav, and switch nothing but in-panel views (sheet, dialog, in-panel view). All three fix the same data defects: the list is **nearest first from the user's location** (not 200 rows `ORDER BY name`, use-viewport-resources.ts:81), the start position is the user (or a town/ZIP they type) instead of the US centroid (map-panel.tsx:381-383), open/closed status is derived from `hours_of_operation` (never a hard "Closed"), and hours render as a seven-day table with today marked (never `weekly_hours: 1508`, map-panel.tsx:741-742).

**A — Full-screen map + three-state bottom sheet (Material 3 standard sheet).** The map fills the card. Search, the filter button and quick category chips float on top; the list lives in a non-modal sheet with peek / half / full states. Tapping a pin or a row turns the sheet into the details view (64 %), with Back to the list. Business and alert cards, the hazard menu and the report form all open in the same sheet. Landscape and desktop: the sheet becomes a start-side panel. *Structural idea: one surface (the sheet) carries everything; the map is never covered completely.* Uses the motion-based sheet from the spike (`sheet-spike.md`): handle tap cycles states (SC 2.5.7), pull-down at list top hands over to the sheet.

**B — Map/List toggle + card carousel + full-screen details.** A segmented Map | List control (the tablist that exists today but changes nothing, map-panel.tsx:926-966, finally switches views). Map view shows one swipeable card per resource at the bottom, synced to the selected pin, with Previous/Next buttons as the tap alternative to swiping. A card opens full-screen details inside the panel with a sticky action bar. SNAP, volunteer listings and Suggest live in a ⋯ menu. Desktop: list | map | details columns. *Structural idea: two modes the user chooses between; details get the whole panel.*

**C — List-first + numbered mini map + inline details.** The panel opens on the nearest-first list under a 160 px mini map whose pins carry the same numbers as the rows. Tapping a row expands it in place (hours, directions, call, save). Tabs split Resources / Businesses / Alerts. "Expand map" switches to a full map with a selected-pin card and a "Show list" button. A sticky bottom bar holds Report hazard and Add or suggest. *Structural idea: reading comes first; the map is a secondary, opt-in view.*

### Tap counts (from the open Resource Map panel, signed in)

| Task | A | B | C |
|---|---|---|---|
| Nearby resource → details with hours (location on) | **1** (row or pin) | **1** (card) · 2 via List | **1** (row expands) |
| Same with location denied | 3 (town/ZIP field, Go, row) | 3 | 3 |
| Back from details to the list | 1 (Back) | 1 (Back) | 1 (row header) |
| One category filter | 1 (quick chip) | 3 (Filter, option, Show) | 3 |
| SNAP layer on | 1 (chip) | 2 (⋯, switch) | 3 (Filters, switch, Show) |
| Start a hazard report (pin step) | 2 (shield, type) | 2 | 2 (Report hazard, type) |
| Provider: remove own volunteer listing | 2 (shield, Remove) + confirm | 2 (⋯, Remove) + confirm | 1 (Remove on the list card) + confirm |

Every drag has a single-pointer alternative: sheet handle tap (A), Previous/Next (B), zoom +/− and near-me (all), and My location / Tap map to place / address search for the report pin (all).

## 4. Control placement

Sizes are the measured `getBoundingClientRect()` minimum over all frames (Chromium, 1×). Primary = must be ≥ 44×44; all others ≥ 24×24.

### Variant A

| Element | `data-control` | Action | Size (W×H px, min) | Primary? | Tap alternative to drag |
|---|---|---|---|---|---|
| Edit alert | `alert-edit` | Reporter edit mode | 83×44 | no | — |
| Gone now | `alert-gone` | Vote clear | 160×44 | yes | — |
| Remove | `alert-remove` | Reporter delete (confirm) | 77×44 | no | — |
| Still here | `alert-still` | Vote confirm | 158×44 | yes | — |
| View details | `business-view` | Open /s/business/<id> | 326×44 | yes | — |
| Go | `denied-go` | Submit town/ZIP | 51×44 | yes | — |
| Try my location again | `denied-retry` | Re-request geolocation | 140×44 | no | — |
| Town or ZIP | `denied-zip` | Geocode typed place, centre there | 197×44 | yes | — |
| Back | `detail-back` | Return to list / map | 44×44 | yes | Alternative to swipe-down / edge swipe |
| Call | `detail-call` | tel: link | 81×56 | yes | — |
| Get Directions | `detail-directions` | Open maps app with address | 79×56 | yes | — |
| Get Help | `detail-gethelp` | Open AI Assistant panel with this place | 256×44 | no | — |
| Save Resource | `detail-save` | Save (signed in) | 81×56 | yes | — |
| Sign up to save | `detail-save-guest` | Open sign-up | 104×56 | yes | — |
| Website | `detail-website` | Open website (new tab) | 256×44 | no | — |
| Suggest a Resource | `empty-suggest` | Open suggest dialog | 147×44 | no | — |
| Zoom out | `empty-zoomout` | Zoom out one level and refetch | 145×44 | yes | — |
| Ask the assistant | `error-assistant` | handleAskAssistantAboutMapError | 300×44 | no | — |
| Try again | `error-retry` | Refetch | 300×44 | yes | — |
| Show N resources | `filter-apply` | Apply and close | 187×48 | yes | — |
| Category option | `filter-category` | Toggle category | 256×44 | no | — |
| Clear | `filter-clear` | Clear filters | 69×48 | no | — |
| Close filters | `filter-close` | Close without applying | 44×44 | yes | — |
| Filter button | `filter-open` | Open Filters (sheet / view / dialog) | 48×48 | yes | — |
| SNAP layer switch | `filter-snap` | Show/hide SNAP retailers | 42×24 | no | — |
| Report type row (×4) | `hazard-entry` | Start report wizard | 256×56 | yes | — |
| Report or add (shield) | `hazard-fab` | Open Safety & Resources | 56×56 | yes | — |
| Resource row | `list-row` | Open details (A, B) / expand inline (C) | 264×70 | yes | — |
| Resource pin | `marker` | Select resource → details (sheet / card / row) | 44×44 | yes | Pins are tapped, not dragged |
| Safety-alert pin | `marker-alert` | Open alert card | 44×44 | yes | — |
| Business pin | `marker-business` | Open business card | 44×44 | yes | — |
| Close menu | `menu-close` | Close Safety & Resources | 44×44 | yes | Alternative to swipe-down |
| Near me | `near-me` | Geolocate, recentre, re-sort nearest first | 44×44 | yes | Alternative to panning |
| Hide list | `panel-toggle` | Collapse side panel | 100×44 | yes | — |
| Quick category chip | `quick-chip` | Toggle one category | 54×40 | no | Chip row scrolls; Filters lists all |
| Address search | `report-address` | Geocode address → pin | 326×44 | yes | Alternative to dragging pin/map |
| Back | `report-back` | Back to report types | 44×44 | yes | — |
| Severity option (×4) | `report-severity` | Choose severity | 159×44 | no | — |
| Place alert here | `report-submit` | Submit alert | 326×48 | yes | — |
| Tap map to place | `report-tap-place` | Next map tap sets the pin | 159×44 | no | Alternative to dragging pin/map |
| My location | `report-use-location` | Put pin at GPS position | 159×44 | yes | Alternative to dragging pin/map |
| Search field | `search` | Server search (use-resource-search) | 150×44 | yes | — |
| Close card | `sheet-close` | Back to list | 44×44 | yes | Alternative to swipe-down |
| Sheet handle | `sheet-handle` | Cycle peek → half → full | 288×44 | yes | Tap alternative to dragging the sheet (SC 2.5.7) |
| Create free account (guest banner) | `shell-guest-signup` | Open sign-up | 117×24 | no | — |
| Menu (shell) | `shell-menu` | Open shell menu | 44×44 | no | — |
| Bottom nav item (×5, shell) | `shell-nav` | Panel switch (existing) | 60×56 | no | — |
| Rail item (shell) | `shell-rail` | Panel switch (existing) | 80×40 | no | — |
| Sign Up (shell) | `shell-signup` | Open sign-up | 107×44 | no | — |
| SNAP toggle | `snap-toggle` | Show/hide SNAP retailers (aria-pressed) | 86×40 | no | — |
| Suggest a Resource | `suggest-resource` | Open suggest dialog | 256×70 | yes | — |
| Add yourself as a resource | `volunteer-add` | Open volunteer registration | 326×56 | yes | — |
| Remove listing | `volunteer-remove` | Withdraw own listing (confirm) | 79×44 | no | — |
| Zoom in | `zoom-in` | Map zoom +1 | 44×44 | no | Alternative to pinch |
| Zoom out | `zoom-out` | Map zoom −1 | 44×44 | no | Alternative to pinch |

### Variant B

| Element | `data-control` | Action | Size (W×H px, min) | Primary? | Tap alternative to drag |
|---|---|---|---|---|---|
| Edit alert | `alert-edit` | Reporter edit mode | 83×44 | no | — |
| Gone now | `alert-gone` | Vote clear | 151×44 | yes | — |
| Remove | `alert-remove` | Reporter delete (confirm) | 77×44 | no | — |
| Still here | `alert-still` | Vote confirm | 149×44 | yes | — |
| View details | `business-view` | Open /s/business/<id> | 308×44 | yes | — |
| Resource card | `carousel-card` | Open full details | 182×70 | yes | — |
| Next | `carousel-next` | Next card + pan to its pin | 44×44 | yes | Alternative to swiping cards |
| Previous | `carousel-prev` | Previous card + pan to its pin | 44×44 | yes | Alternative to swiping cards |
| Go | `denied-go` | Submit town/ZIP | 51×44 | yes | — |
| Try my location again | `denied-retry` | Re-request geolocation | 140×44 | no | — |
| Town or ZIP | `denied-zip` | Geocode typed place, centre there | 197×44 | yes | — |
| Back | `detail-back` | Return to list / map | 44×44 | yes | Alternative to swipe-down / edge swipe |
| Call | `detail-call` | tel: link | 83×56 | yes | — |
| Close details | `detail-close` | Close detail column | 44×44 | yes | — |
| Get Directions | `detail-directions` | Open maps app with address | 81×56 | yes | — |
| Get Help | `detail-gethelp` | Open AI Assistant panel with this place | 256×44 | no | — |
| Save Resource | `detail-save` | Save (signed in) | 83×56 | yes | — |
| Sign up to save | `detail-save-guest` | Open sign-up | 107×56 | yes | — |
| Website | `detail-website` | Open website (new tab) | 256×44 | no | — |
| Suggest a Resource | `empty-suggest` | Open suggest dialog | 147×44 | no | — |
| Zoom out | `empty-zoomout` | Zoom out one level and refetch | 145×44 | yes | — |
| Ask the assistant | `error-assistant` | handleAskAssistantAboutMapError | 300×44 | no | — |
| Try again | `error-retry` | Refetch | 300×44 | yes | — |
| Show N resources | `filter-apply` | Apply and close | 187×48 | yes | — |
| Back | `filter-back` | Close Filters view | 44×44 | yes | — |
| Category option | `filter-category` | Toggle category | 159×44 | no | — |
| Clear | `filter-clear` | Clear filters | 69×48 | no | — |
| Filter button | `filter-open` | Open Filters (sheet / view / dialog) | 44×44 | yes | — |
| SNAP layer switch | `filter-snap` | Show/hide SNAP retailers | 42×24 | no | — |
| Report type row (×4) | `hazard-entry` | Start report wizard | 256×56 | yes | — |
| Report or add (shield) | `hazard-fab` | Open Safety & Resources | 48×48 | yes | — |
| Resource row | `list-row` | Open details (A, B) / expand inline (C) | 295×68 | yes | — |
| Resource pin | `marker` | Select resource → details (sheet / card / row) | 44×44 | yes | Pins are tapped, not dragged |
| Safety-alert pin | `marker-alert` | Open alert card | 44×44 | yes | — |
| Business pin | `marker-business` | Open business card | 44×44 | yes | — |
| Back | `menu-back` | Close Safety & Resources view | 44×44 | yes | — |
| More (⋯) | `more-menu` | SNAP, listings, add, suggest | 44×44 | yes | — |
| Near me | `near-me` | Geolocate, recentre, re-sort nearest first | 44×44 | yes | Alternative to panning |
| Close card | `popup-close` | Close business/alert card | 44×44 | yes | — |
| Address search | `report-address` | Geocode address → pin | 326×44 | yes | Alternative to dragging pin/map |
| Back | `report-back` | Back to report types | 44×44 | yes | — |
| Severity option (×4) | `report-severity` | Choose severity | 159×44 | no | — |
| Place alert here | `report-submit` | Submit alert | 326×48 | yes | — |
| Tap map to place | `report-tap-place` | Next map tap sets the pin | 159×44 | no | Alternative to dragging pin/map |
| My location | `report-use-location` | Put pin at GPS position | 159×44 | yes | Alternative to dragging pin/map |
| Search field | `search` | Server search (use-resource-search) | 181×44 | yes | — |
| Search button | `search-open` | Reveal search field in top bar | 44×44 | yes | — |
| Create free account (guest banner) | `shell-guest-signup` | Open sign-up | 117×24 | no | — |
| Menu (shell) | `shell-menu` | Open shell menu | 44×44 | no | — |
| Bottom nav item (×5, shell) | `shell-nav` | Panel switch (existing) | 60×56 | no | — |
| Rail item (shell) | `shell-rail` | Panel switch (existing) | 80×40 | no | — |
| Sign Up (shell) | `shell-signup` | Open sign-up | 107×44 | no | — |
| SNAP toggle | `snap-toggle` | Show/hide SNAP retailers (aria-pressed) | 44×24 | no | — |
| Suggest a Resource | `suggest-resource` | Open suggest dialog | 256×44 | yes | — |
| List tab | `view-list` | List view | 49×44 | yes | — |
| Map tab | `view-map` | Map view | 53×44 | yes | — |
| Add yourself as a resource | `volunteer-add` | Open volunteer registration | 272×44 | no | — |
| Remove listing | `volunteer-remove` | Withdraw own listing (confirm) | 79×44 | no | — |
| Zoom in | `zoom-in` | Map zoom +1 | 44×44 | no | Alternative to pinch |
| Zoom out | `zoom-out` | Map zoom −1 | 44×44 | no | Alternative to pinch |

### Variant C

| Element | `data-control` | Action | Size (W×H px, min) | Primary? | Tap alternative to drag |
|---|---|---|---|---|---|
| Collapse alert | `alert-collapse` | Collapse expanded alert row | 44×44 | yes | — |
| Edit alert | `alert-edit` | Reporter edit mode | 83×44 | no | — |
| Gone now | `alert-gone` | Vote clear | 152×44 | yes | — |
| Remove | `alert-remove` | Reporter delete (confirm) | 77×44 | no | — |
| Still here | `alert-still` | Vote confirm | 150×44 | yes | — |
| Add or suggest | `bar-add` | Open add/suggest menu | 129×44 | yes | — |
| Report hazard | `bar-report` | Open report dialog | 131×44 | yes | — |
| View details | `business-view` | Open /s/business/<id> | 308×44 | yes | — |
| Go | `denied-go` | Submit town/ZIP | 51×44 | yes | — |
| Try my location again | `denied-retry` | Re-request geolocation | 140×44 | no | — |
| Town or ZIP | `denied-zip` | Geocode typed place, centre there | 249×44 | yes | — |
| Call | `detail-call` | tel: link | 75×56 | yes | — |
| Get Directions | `detail-directions` | Open maps app with address | 73×56 | yes | — |
| Get Help | `detail-gethelp` | Open AI Assistant panel with this place | 240×44 | no | — |
| Save Resource | `detail-save` | Save (signed in) | 75×56 | yes | — |
| Sign up to save | `detail-save-guest` | Open sign-up | 99×56 | yes | — |
| Website | `detail-website` | Open website (new tab) | 240×44 | no | — |
| Suggest a Resource | `empty-suggest` | Open suggest dialog | 147×44 | no | — |
| Zoom out | `empty-zoomout` | Zoom out one level and refetch | 145×44 | yes | — |
| Ask the assistant | `error-assistant` | handleAskAssistantAboutMapError | 300×44 | no | — |
| Try again | `error-retry` | Refetch | 300×44 | yes | — |
| Show N resources | `filter-apply` | Apply and close | 187×48 | yes | — |
| Category option | `filter-category` | Toggle category | 256×44 | no | — |
| Clear | `filter-clear` | Clear filters | 69×48 | no | — |
| Close filters | `filter-close` | Close without applying | 44×44 | yes | — |
| Filter button | `filter-open` | Open Filters (sheet / view / dialog) | 48×48 | yes | — |
| SNAP layer switch | `filter-snap` | Show/hide SNAP retailers | 42×24 | no | — |
| Report type row (×4) | `hazard-entry` | Start report wizard | 256×56 | yes | — |
| Resource row | `list-row` | Open details (A, B) / expand inline (C) | 264×70 | yes | — |
| Resources / Businesses / Alerts tab | `list-tab` | Switch list content | 83×44 | yes | — |
| Close card | `map-card-close` | Deselect pin | 44×44 | yes | — |
| Details | `map-card-open` | Back to list with row expanded | 71×44 | yes | — |
| Show list | `map-collapse` | Back to list | 115×44 | yes | — |
| Expand map | `map-expand` | Full map view | 129×44 | yes | — |
| Resource pin | `marker` | Select resource → details (sheet / card / row) | 44×44 | yes | Pins are tapped, not dragged |
| Business pin | `marker-business` | Open business card | 44×44 | yes | — |
| Near me | `near-me` | Geolocate, recentre, re-sort nearest first | 44×44 | yes | Alternative to panning |
| Address search | `report-address` | Geocode address → pin | 326×44 | yes | Alternative to dragging pin/map |
| Close | `report-close` | Cancel report | 44×44 | yes | — |
| Severity option (×4) | `report-severity` | Choose severity | 159×44 | no | — |
| Place alert here | `report-submit` | Submit alert | 326×48 | yes | — |
| Tap map to place | `report-tap-place` | Next map tap sets the pin | 159×44 | no | Alternative to dragging pin/map |
| My location | `report-use-location` | Put pin at GPS position | 159×44 | yes | Alternative to dragging pin/map |
| Expanded row header | `row-collapse` | Collapse row | 240×48 | yes | — |
| Search field | `search` | Server search (use-resource-search) | 150×44 | yes | — |
| Create free account (guest banner) | `shell-guest-signup` | Open sign-up | 117×24 | no | — |
| Menu (shell) | `shell-menu` | Open shell menu | 44×44 | no | — |
| Bottom nav item (×5, shell) | `shell-nav` | Panel switch (existing) | 60×56 | no | — |
| Rail item (shell) | `shell-rail` | Panel switch (existing) | 80×40 | no | — |
| Sign Up (shell) | `shell-signup` | Open sign-up | 107×44 | no | — |
| Suggest a Resource | `suggest-resource` | Open suggest dialog | 256×70 | yes | — |
| Remove listing | `volunteer-remove` | Withdraw own listing (confirm) | 79×44 | no | — |
| Zoom in | `zoom-in` | Map zoom +1 | 44×44 | no | Alternative to pinch |
| Zoom out | `zoom-out` | Map zoom −1 | 44×44 | no | Alternative to pinch |

## 5. Capability coverage

Every control the current panel offers (Phase 1) and where it lives.

| Current capability (file:line) | A | B | C |
|---|---|---|---|
| Search, server FTS (map-panel.tsx:1070 input; use-resource-search.ts) | floating search pill | search button → search field in top bar | search field above mini map |
| Category filter + chips (map-panel.tsx filter button, `filterCategories`) | filter button → full sheet; quick chips | filter button → full-screen Filters | Filters button → full-screen dialog |
| Map/List toggle (:926-966, currently inert) | sheet states replace it | segmented control (works) | list default + Expand map / Show list |
| Marker tap → popup + details (resource-marker.tsx:53,98) | sheet details | carousel card → full details | expanded-map card → row expands |
| Clusters (cluster-marker.tsx) | unchanged on map; tap zooms | same | same |
| Get Directions / Get Help / Save Resource / admin Edit in admin (map-panel.tsx ResourceDetail) | action row + Get Help row; admin link kept below | sticky bar + Get Help row | inline action row + Get Help row |
| Business / org / SNAP retailer popups (business-marker.tsx:61, org-marker.tsx:68, snap-retailer-marker.tsx:73) | place card in sheet | single card over map | Businesses tab / expanded-map card |
| Safety-alert popup, votes, reporter edit/remove (safety-alert-marker.tsx:187-303) | alert card in sheet | card over map | Alerts tab, expanded row |
| SNAP layer toggle (:1191) | SNAP chip | ⋯ menu switch | filter dialog switch |
| Hazard menu + 4 report types + Suggest + Add yourself (hazard-bubble-menu.tsx:492-590) | FAB → modal sheet | FAB → in-panel view | bottom bar → step dialog |
| Report pin placement (drag pin, address search, severity) (hazard-bubble-menu.tsx:590-643) | crosshair + My location / Tap map / address | same, map strip in view | same, step 2 |
| Volunteer speed dial: listings, remove, add (volunteer-resource-fab.tsx:177-262) | inside the Safety & Resources sheet | ⋯ menu | "Your listings" card on the list |
| Deep link `#map?focus=` + miss status (:763-798, :1172) | opens sheet details; miss line under chips | opens details; miss line under top bar | expands row; miss line at top |
| Geolocate + zoom (map-view.tsx:205-206) | own 44 px zoom +/− and near-me | same | same (expanded map) |

## 6. Reflow at 320

| Variant | 320×568 frames | scrollWidth ≤ clientWidth |
|---|---|---|
| A | 320x568-near, 320x568-detail, 320x568-filter, 320x568-hazard | all pass (320/320, 320/320, 320/320, 320/320) |
| B | 320x568-near, 320x568-detail, 320x568-filter, 320x568-hazard | all pass (320/320, 320/320, 320/320, 320/320) |
| C | 320x568-near, 320x568-detail, 320x568-filter, 320x568-hazard | all pass (320/320, 320/320, 320/320, 320/320) |

The map canvas is the one exemption from SC 1.4.10; it is clipped to the card in every variant. Horizontal chip rows (A) and the carousel (B) scroll inside their own box and never widen the page.

## 7. Self-check

| Variant | Frames | Overflow pass/fail | Targets pass/fail | Contrast pass/fail |
|---|---|---|---|---|
| A | 23 | 23 / 0 | 657 / 0 | 682 / 0 |
| B | 23 | 23 / 0 | 474 / 0 | 644 / 0 |
| C | 23 | 23 / 0 | 497 / 0 | 848 / 0 |

Method: Playwright 1.60 Chromium, each frame opened from `file://…/variant-x.html?frame=<id>` at its exact viewport, 1×. Overflow = `documentElement.scrollWidth ≤ clientWidth` (the map canvas is `absolute inset-0` inside an `overflow-hidden` card, so it never adds width). Targets = `getBoundingClientRect()` of every visible `[data-control]` (primary ≥ 44×44, others ≥ 24×24). Contrast = computed `color` against the nearest background with alpha ≥ 0.85, translucent layers composited, colours resolved through a canvas (Tailwind v4 emits oklch); 3:1 for ≥ 24 px or ≥ 18.66 px bold. Text over the map image would be skipped; there was none (all map overlays sit on opaque chips).

Iterations: run 1 measured the gallery page instead of the frame, because `document.write` ran during parsing, so it was discarded. Run 2 found 25 undersized targets: the B top-bar buttons shrank to 22–24 px, and three card close buttons measured 38–41 px. It also found 118 contrast failures, all on C's numbered badges (white text on the category hex, 2.3–4.5:1). Fixes: `shrink-0` on the buttons, a tighter B bar with icons hidden below 360 px, and white badges with a coloured ring and dark text. Visual review then caught two overlaps the checks do not measure: at 320, A's near-me button sat under the sheet (the controls now form a row at short heights), and B's shield overlapped the carousel's Next button (the shield moved into the carousel header). **Not machine-checked:** whether one control covers another. This was reviewed by eye on 17 of the 69 screenshots (A: 390 near, detail, hazard, rtl-ar · 320 near · 844 near · 1280 detail; B: 390 near, report, hmn · 320 near · 844 detail; C: 390 detail, alert · 320 near, filter · 844 detail). The other 52 have not been looked at.

## 8. Trade-offs

**A — sheet**
- + Map and list visible together; the shortest path (1 tap from a pin or row to hours); one pattern for every overlay; matches the spike winner.
- − Most custom engineering: snap logic, scroll hand-off at list top, iOS toolbar resize, keyboard and VoiceOver behaviour on the handle. Emulation could not prove real-iOS touch (sheet-spike.md "What emulation cannot prove").
- − At 320×568 the peek leaves ~250 px of map under three floating rows of controls.

**B — toggle + carousel**
- + Each view is simple; details get the whole panel with a sticky Directions bar; the existing tablist finally works.
- − The carousel shows one resource at a time; comparing needs List mode (one more tap). Swiping cards and panning the map compete for horizontal gestures.
- − Full-screen details hide the map, so "where is it" needs Back.

**C — list-first**
- + Readable at any size, best for long locales and screen readers; no gesture conflicts; numbered pins tie list and map together; the two bottom actions are always in thumb reach.
- − The map is small until expanded, which weakens the "look at resources on the map" goal literally stated by the owner.
- − Inline expansion makes long pages; the bottom bar costs 64 px.

## 9. Recommendation

**Variant A — full-screen map with the three-state bottom sheet.**

The owner's complaint is that resources cannot be *seen on the map*. A is the only direction where the map stays visible in every state, including details, filters at half and every popup, and a phone user reaches hours in one tap from a pin or a row. One surface absorbs the five overlays that break today: 320 px Mapbox popups, the `w-80` hazard panel, the speed-dial backdrop, the off-screen detail column and the inert map/list tabs. It is also the model the sheet spike already de-risked: motion-based, about 4.6 KB gz, no new dependency, reduced motion honoured, and a handle tap that cycles states. Landscape and desktop reuse the same content as a start-side panel, so one component serves every size.

What would change the call: if real-device testing of the sheet (iPhone Safari, Capacitor WKWebView, Android) fails the pull-down hand-off at list top, **C** is the fallback with no gesture risk. B is the weakest fit because it hides the map whenever details are open.

## Findings outside the brief

1. Every list row says **Closed**: `MapResource.status` is never set (map-panel.tsx:740-746 builds `hours` but not `status`), and the row renders red "Closed" whenever status ≠ 'open' (map-panel.tsx:236-244). This shows on every production screenshot.
2. The search path drops hours: `searchRowToMapResource` sets `hours_of_operation: null` (map-panel.tsx:190; use-resource-search.ts:185), so details opened from a search can never show hours. The designs show hours on every path, which needs `search_resources` to return `hours_of_operation`. **This is a data-field decision for the owner.**
3. About 30 map strings are hard-coded English: Resources, Search..., Get Directions, Get Help, Save Resource, Open/Closed, the hazard menu, the severities, the popup labels and the volunteer dial. Only `focusNotOnMap` and `filterCategories` are in `lib/i18n-map-member.ts`. The `rtl-ar` frame shows the result: English inside RTL reorders to "resources near you 6".
4. List chips use English `getCategoryLabel` (map-panel.tsx:210-211) although `resourceCategoryLabel` in `lib/i18n-resource-categories.ts:156` already has all 14 locales.
5. Category colour drift in `lib/resource-categories.ts:16-35`: food has a green marker with an orange chip, and employment has a violet marker with a green chip.
6. The hazard trigger is `bg-amber-500` with a white icon (hazard-bubble-menu.tsx:492), about 2.1:1, below the SC 1.4.11 3:1 floor. The mockups use `bg-amber-700` (about 5:1).
7. `hours_of_operation` is a free-form `Record<string,string>` (use-viewport-resources.ts:43), and non-weekday keys such as `weekly_hours` print raw (map-panel.tsx:741-742). Before building, count the distinct keys in production.
8. Shell changes outside map-panel.tsx are needed in every variant: drop the map region padding on phones (feed-shell.tsx:781,787), and add a `max-height:500px` landscape rule with an icon-only rail (feed-shell.tsx:324,746,750). Without the landscape rule, the 844×390 card (400 px) is taller than the screen.
9. The guest-banner "Create free account" link is inline `text-xs` (feed-shell.tsx:763-768), so its tap height is probably under 24 px; it was not measured in the app. The mockups give it `min-h-6`.
10. The worktree has no `node_modules`. The CSS was compiled with `@tailwindcss/cli@4.1.18` (the version installed in the main checkout) from a scratch copy of `globals.css`, because `@import "tailwindcss"` cannot resolve inside the worktree.
