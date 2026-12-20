# Community feed, composer and post dialogs (approval page E)

Owner goal: "the full app needs to be able to be used by the use on almost any phone with any size screen."
Every frame sits inside the approved shell (round A, variant **B**: top bar + ☰ drawer, no bottom tab bar; `../shell/README.md`). Bottom sheets use the approved motion sheet whose handle is a button that cycles half ↔ full (`../map/variant-a.html`). Everything stays one page at `/`; sub-tabs, sheets, dialogs and in-panel views are labelled as such below. No new route, panel or data field: impact figures come from `community_impact_summary()` in open PR #251 (`specs/impact-metrics-contract.md`, branch `feature/feed-p3-impact-v1`), so that PR has to merge before any variant's impact surface can ship.

Open `index.html` to compare the three at 390×844, or `variant-a.html`, `variant-b.html`, `variant-c.html` for every frame (`?frame=<id>` opens one frame full-window). Screenshots: `screens/variant-<v>-<w>x<h>-<audience>-<state>[-<lang>].png`. Variant C's two comments frames have no PNG (the capture repeated the feed frame); open them at `variant-c.html?frame=390x844-member-comments` and `?frame=320x568-member-comments`.

## Rounds

| round | date | commit | variants | owner choice |
|---|---|---|---|---|
| 1 | 2026-12-19 | 393c96d | A card stream + sticky section tabs + sheet composer · B compact list + section menu + full-screen stepped composer · C today digest + sections in the ☰ drawer + inline composer | **C** (owner, 2026-12-19): today digest grouped by type, sections in the ☰ drawer under Community, inline composer with type chips, impact as the digest header. |

## Evidence

**Usable widths** (shell B, from `../shell/README.md`, which derives them from `components/layout/feed-shell.tsx` at develop 298412b: outer `p-4 md:p-8` :746, card `max(400px, calc(100vh - 250px))` :750, inner `p-6` :784, sidebar `w-24` :324).

| frame | today | shell B (all variants) | feed column per variant |
|---|---|---|---|
| 320×568 | 320 − 32 (`p-4`) − 48 (`p-6`) = 240, plus the bottom nav | 320 − 16 (`p-2`) − 32 (main `p-4`) = **272** | A, B, C: 272 (card text 248 after the card's `p-3`) |
| 390×844 | 390 − 32 − 48 = 310 | 390 − 16 − 32 = **342** | 342 (text 318) |
| 844×390 | ≥ `md`: desktop layout, card taller than the screen | 844 − 16 − 32 = **796** | A: 796 (cards capped at `max-w-2xl` 672) · B: list 428 + detail pane 368 · C: two columns of 390 |
| 1280×800 | 1280 − 64 − 96 − 48 − 48 = 1024 | 1280 − 64 − 256 side nav = 960 | A: 960 − 320 impact rail − 48 = **592** · B: 960 − 416 detail − 48 = **496** list · C: 912 in two columns of 448 |

**Current controls and capabilities** (every one has a home in every variant; see Capability coverage): sub-tab bar of 6 (`components/panels/feed-panel.tsx:2265-2351`), FeedHeader Ranked/Recent + 4 filters (`components/feed/feed-chrome.tsx:47-90`), inline CreatePostCard with quick update, photo, link resource, seeker limit, notify nearby, report hazard and "More: offer, request…" (`feed-panel.tsx:190-515`), the 8-type wizard sheet `h-[92vh]` (`components/panels/post-type-wizard.tsx:108-115, :418`) with the petition success screen (:333), guest create-account card (`feed-panel.tsx:2458`), safety strip (`components/feed/safety-strip.tsx:48`), card actions like / comments / share / embed / follow / author sheet / opt in / withdraw / author opt-in management / poll vote / sign petition / event check-in (`components/feed/feed-post-card.tsx:73-202, :355, :478`), the ⋯ menu edit / history / copy link / report / delete / hold / remove / restore / edit in admin (`feed-panel.tsx:2019-2041`), the edit dialog phases and conflict view (`components/feed/post-edit-dialog.tsx:69-73, :371-406`; `post-edit-conflict.tsx:70`), the history dialog (`post-history-dialog.tsx:130`), comments (`comment-thread.tsx:313`). Sample data follows the `Post` shape (`components/feed/post-model.ts:163`) and the 7 `POST_TYPE_VALUES` (:41); names and places are invented.

**Strings.** Labels come verbatim from `lib/i18n-feed-chrome.ts`, `i18n-feed-card.ts`, `i18n-feed-composer.ts`, `i18n-feed-comments.ts`, `i18n-feed-edit.ts` and, for impact, `lib/i18n-impact.ts` on the PR #251 branch. **Longest locale for this page, measured** (sum of every string in those five dictionaries): en 8,615, es 10,114, ht 8,961, vi 9,139, ar 7,717, zh 3,035, so 10,257, fr 11,074, pt 10,003, ru 9,718, ko 4,665, tl 10,503, am 6,268, hmn 11,242. The winner is **hmn**, not tl (tl is 3rd on this page; it won the shell round's smaller key set), so the long-string frames use `hmn`. The RTL frames use `ar`.

## Variants

- **A — Card stream · sticky section tabs · bottom-sheet composer.** Keeps today's information order (ranked stream of full cards) and today's six sub-tabs, but as one sticky, sideways-scrolling tab row under the top bar with 44px tabs. Every card action (like, comment, share, vote, sign, opt in, check in) is one tap on the card. "Create post" is pinned at the bottom for the thumb and opens the approved motion sheet: type list, then the form in the same sheet with the submit button pinned in the sheet footer. Comments, the ⋯ menu, edit, conflict and history are sheets too. **Impact:** a one-line "Community reach" strip at the top of the Feed tab (19,121 resources · 16,704 ZIP codes) that expands in place to every figure; on desktop it is a permanent right-hand rail.
- **B — Compact list · section menu · full-screen stepped composer.** Information density first: each post is a two-line row with type, like, comment and ⋯; tapping a row opens an in-panel post view (full card + comments) and, from 844 wide, a detail pane beside the list. The six sections collapse into one "Feed ▾" picker that opens a sheet. Creating a post is a full-screen two-step flow (Step 1 of 2: type, Step 2 of 2: form) with Back and Submit pinned. The ⋯ menu is an anchored popover. **Impact:** a seventh entry, "Impact", in the section picker, showing every figure in a 2-column (3 on wide screens) grid with "How we count".
- **C — Today digest · sections in the ☰ drawer · inline composer.** The Feed becomes a digest: a brand-green "Community reach" header with three big catalog figures and the community line, an inline composer that expands in place (type chips under the field switch it to request, offer, poll, event, petition, resource or safety), then the loaded posts grouped as Neighbors asking · Offers · Coming up · Have your say · Updates. The six sections move into the shell drawer as sub-items under Community & Messages. Comments expand inside the card; edit, conflict and history are centred dialogs. **Impact:** always visible as the digest header; "All figures" expands every figure.

## Control placement

### Variant A
| element | `data-control` | action | size WxH px (min–max across frames) | primary? | tap alternative to drag |
|---|---|---|---|---|---|
| Top bar ☰ | `shell-menu` | open navigation drawer (shell B) | 44×44 | yes (≥44) | — |
| Top bar avatar | `shell-avatar` | open drawer, account section | 44×44 | yes (≥44) | — |
| Sub-tab Feed | `tab-feed` | show Feed tabpanel (feed-panel.tsx:2265) | 57×44 – 144×44 | yes (≥44) | tab row scrolls sideways; every tab is also reachable with arrow keys and by tapping after a short scroll; alt: drawer |
| Sub-tab Events | `tab-events` | sub-tab events | 68×44 – 101×44 | yes (≥44) | — |
| Sub-tab Businesses | `tab-businesses` | sub-tab businesses | 99×44 – 111×44 | yes (≥44) | — |
| Sub-tab Organizations | `tab-organizations` | sub-tab organizations | 80×44 – 130×44 | yes (≥44) | — |
| Sub-tab Petitions | `tab-petitions` | sub-tab petitions | 69×44 – 82×44 | yes (≥44) | — |
| Impact strip | `impact-toggle` | expand / collapse community_impact_summary() figures | 270×52 – 670×68 | yes (≥44) | — |
| Ranked / Recent | `rank` | onRankModeChange (feed-chrome.tsx:55) | 60×32 – 127×32 | no (≥24) | — |
| Filter chip (All / Following / My Posts / Announcements) | `filter` | onFilterChange (feed-chrome.tsx:74) | 41×36 – 141×36 | no (≥24) | chip row scrolls; tap after scroll |
| Safety-alert strip item | `safety-alert` | setActivePanel('map') (safety-strip.tsx:48) | 272×44 – 672×58 | yes (≥44) | — |
| Author name | `author-profile` | open AppreciationSheet (feed-post-card.tsx:355) | 57×24 – 114×24 | no (≥24) | — |
| Follow | `follow` | onFollow / onUnfollow | 44×24 – 62×24 | no (≥24) | — |
| Post ⋯ | `post-menu` | open actions menu (post-card-actions.tsx:57) | 44×44 | yes (≥44) | — |
| Opt In | `opt-in` | onOptIn (spots left shown) | 96×44 | yes (≥44) | — |
| Like | `like` | onLike (aria-pressed) | 82×44 – 215×44 | yes (≥44) | — |
| Comments | `comments` | open comment thread | 82×44 – 215×44 | yes (≥44) | — |
| Share | `share` | onShare: native share or copy link | 82×44 – 215×44 | yes (≥44) | — |
| Poll option | `poll-vote` | cast vote | 246×44 – 646×44 | yes (≥44) | — |
| "Edited" label | `edited-history` | onAction('history') | 36×24 – 55×24 | no (≥24) | — |
| Sign petition | `petition-sign` | onSignPetition (feed-post-card.tsx:478) | 220×44 – 620×44 | yes (≥44) | — |
| Load more posts | `load-more` | fetch next page | 272×44 – 672×44 | yes (≥44) | — |
| Create post / New post | `create-post` | open composer | 135×44 – 358×48 | yes (≥44) | — |
| Top bar Sign in | `shell-signin` | link to /login | 71×44 | yes (≥44) | — |
| Guest banner: Create free account | `shell-guest-signup` | link to /signup | 117×32 | no (≥24) | — |
| Guest action (opt in / vote / sign / check in) | `signup-to-act` | sign-up-to-act dialog | 168×44 – 540×44 | yes (≥44) | — |
| Like (guest) | `signup-to-act-like` | sign-up-to-act dialog (feed-panel.tsx:2227) | 82×44 – 189×44 | yes (≥44) | — |
| Pinned: Create free account | `pinned-create-account` | link to /signup | 288×48 – 358×48 | yes (≥44) | — |
| Pinned: Sign in to post | `pinned-signin` | link to /login | 358×48 | yes (≥44) | — |
| Retry | `feed-retry` | refreshFeed() | 308×44 | yes (≥44) | — |
| Empty: General Update | `empty-create` | open composer with General Update | 300×44 | yes (≥44) | — |
| Sheet scrim | `sheet-scrim` | close sheet | 320×568 – 390×844 | no (≥24) | swipe-down-to-close: tap scrim or × |
| Sheet handle (button) | `sheet-handle` | cycle half ↔ full | 320×44 – 390×44 | yes (≥44) | drag the sheet; tap the handle instead (SC 2.5.7) |
| Sheet × | `sheet-close` | close sheet | 44×44 | yes (≥44) | — |
| Type: General Update | `type-general` | step 2 with update form | 358×56 | yes (≥44) | — |
| Type: Seeking Help | `type-seeker_request` | request form | 358×56 | yes (≥44) | — |
| Type: Offering Help | `type-source_offer` | offer form | 358×56 | yes (≥44) | — |
| Type: Link a Resource | `type-resource` | resource form | 358×56 | yes (≥44) | — |
| Type: Community Poll | `type-poll` | poll form | 358×56 | yes (≥44) | — |
| Type: Community Event | `type-event` | event form | 358×56 | yes (≥44) | — |
| Type: Safety Warning | `type-safety` | panelParams.openSafetyReport + setActivePanel('map') | 358×56 | yes (≥44) | — |
| Type: Petition Draft | `type-petition` | petition form | 358×56 | yes (≥44) | — |
| Back to post types | `back-to-types` | step 1 | 159×44 | yes (≥44) | — |
| Poll question | `f-q` | text | 358×44 | yes (≥44) | — |
| Poll option field | `f-option` | text | 306×44 | yes (≥44) | — |
| Remove option | `f-option-remove` | remove option n | 44×44 | yes (≥44) | — |
| + Add option | `f-option-add` | add option | 102×44 | yes (≥44) | — |
| Poll end | `f-pe` | datetime | 358×44 | no (≥24) | — |
| Submit (Create Poll / Post Request …) | `compose-submit` | insert post / petition draft | 304×48 – 374×48 | yes (≥44) | — |
| Petition success: Close | `petition-done` | close composer | 358×44 | yes (≥44) | — |
| Menu: Copy link | `menu-copy-link` | copy /s/post link | 358×48 | yes (≥44) | — |
| Menu: Copy embed code | `menu-embed` | onEmbed | 358×48 | yes (≥44) | — |
| Menu: Report | `menu-report` | report dialog (signup_to_report for guests) | 358×48 | yes (≥44) | — |
| Menu: Hold for review | `menu-hold` | moderation hold | 358×48 | yes (≥44) | — |
| Menu: Remove… | `menu-remove` | remove confirm | 358×48 | yes (≥44) | — |
| Menu: Edit in admin | `menu-edit-admin` | open /moderation focused post | 358×48 | yes (≥44) | — |
| Comment Reply | `comment-reply` | open reply field | 49×32 | no (≥24) | — |
| Comment Edit | `comment-edit` | edit own comment | 39×32 | no (≥24) | — |
| Comment Delete | `comment-delete` | delete confirm | 54×32 | no (≥24) | — |
| Show more comments | `comments-more` | load more | 190×32 | no (≥24) | — |
| Comment field | `comment-input` | text | 236×44 – 306×44 | yes (≥44) | — |
| Send comment | `comment-send` | post comment | 44×44 | yes (≥44) | — |
| Edit: text | `edit-text` | text | 358×78 | yes (≥44) | — |
| Edit: What changed? | `f-rs` | text | 358×44 | no (≥24) | — |
| Edit Cancel | `edit-cancel` | close dialog | 184×44 | yes (≥44) | — |
| Save changes | `edit-save` | update with version token | 182×44 | yes (≥44) | — |
| Close (gone/removed/error) | `edit-close` | close dialog | 324×44 | yes (≥44) | — |
| Conflict choice | `conflict-choice` | keep mine / use current / combine | 358×54 – 358×70 | yes (≥44) | — |
| Continue | `conflict-continue` | apply choice | 182×44 | yes (≥44) | — |
| Request text | `f-request` | text | 288×78 | yes (≥44) | — |
| Category toggle | `f-category` | toggle category | 56×44 – 90×44 | yes (≥44) | — |
| Seeker limit | `f-cap` | number | 288×44 | no (≥24) | — |
| Add a photo | `f-photo` | image picker | 130×44 | yes (≥44) | — |
| Sub-tab Messages | `tab-messages` | sub-tab messages | 91×44 | yes (≥44) | — |
| Drawer/side nav: Resource Map | `nav-map` | setActivePanel('map') | 239×48 | yes (≥44) | — |
| Drawer: Browse Programs | `nav-search` | setActivePanel('programs') | 239×48 | yes (≥44) | — |
| Drawer: Get Help | `nav-wand` | setActivePanel('wizard') | 239×48 | yes (≥44) | — |
| Drawer: AI Assistant | `nav-chat` | setActivePanel('chat') | 239×48 | yes (≥44) | — |
| Drawer: Community & Messages | `nav-news` | setActivePanel('feed') | 239×48 | yes (≥44) | — |
| Drawer: Overview | `nav-home` | setActivePanel('overview') | 239×48 | yes (≥44) | — |
| Drawer: Documents & Forms | `nav-folder` | setActivePanel('documents') (member roles only) | 239×48 | yes (≥44) | — |
| Drawer: Settings | `nav-gear` | setActivePanel('settings') | 239×48 | yes (≥44) | — |
| Guest create-account card | `guest-create-account` | link to /signup (feed-panel.tsx:2458) | 566×44 | yes (≥44) | — |

### Variant B
| element | `data-control` | action | size WxH px (min–max across frames) | primary? | tap alternative to drag |
|---|---|---|---|---|---|
| Top bar ☰ | `shell-menu` | open navigation drawer (shell B) | 44×44 | yes (≥44) | — |
| Top bar avatar | `shell-avatar` | open drawer, account section | 44×44 | yes (≥44) | — |
| Section picker "Feed ▾" | `section-menu` | open section list sheet | 79×44 – 166×44 | yes (≥44) | — |
| Filter chip (All / Following / My Posts / Announcements) | `filter` | onFilterChange (feed-chrome.tsx:74) | 41×36 – 141×36 | no (≥24) | chip row scrolls; tap after scroll |
| Sort button | `sort` | toggle Ranked / Recent (aria-label states current) | 44×44 | yes (≥44) | — |
| Safety-alert strip item | `safety-alert` | setActivePanel('map') (safety-strip.tsx:48) | 272×44 – 496×58 | yes (≥44) | — |
| Post row | `open-post` | open post detail with comments | 270×52 – 494×72 | yes (≥44) | — |
| Like | `like` | onLike (aria-pressed) | 44×44 – 119×44 | yes (≥44) | — |
| Comments | `comments` | open comment thread | 44×44 – 119×44 | yes (≥44) | — |
| Post ⋯ | `post-menu` | open actions menu (post-card-actions.tsx:57) | 44×44 | yes (≥44) | — |
| Load more posts | `load-more` | fetch next page | 272×44 – 496×44 | yes (≥44) | — |
| Create post / New post | `create-post` | open composer | 120×44 – 358×48 | yes (≥44) | — |
| Top bar Sign in | `shell-signin` | link to /login | 71×44 | yes (≥44) | — |
| Guest banner: Create free account | `shell-guest-signup` | link to /signup | 117×32 | no (≥24) | — |
| Guest create-account card | `guest-create-account` | link to /signup (feed-panel.tsx:2458) | 246×44 – 470×44 | yes (≥44) | — |
| Pinned: Create free account | `pinned-create-account` | link to /signup | 288×48 – 358×48 | yes (≥44) | — |
| Pinned: Sign in to post | `pinned-signin` | link to /login | 358×48 | yes (≥44) | — |
| Retry | `feed-retry` | refreshFeed() | 308×44 | yes (≥44) | — |
| Empty: General Update | `empty-create` | open composer with General Update | 300×44 | yes (≥44) | — |
| Close / back | `flow-close` | leave full-screen view | 64×44 – 73×44 | yes (≥44) | — |
| Type: General Update | `type-general` | step 2 with update form | 342×56 | yes (≥44) | — |
| Type: Seeking Help | `type-seeker_request` | request form | 342×56 | yes (≥44) | — |
| Type: Offering Help | `type-source_offer` | offer form | 342×56 | yes (≥44) | — |
| Type: Link a Resource | `type-resource` | resource form | 342×56 | yes (≥44) | — |
| Type: Community Poll | `type-poll` | poll form | 342×56 | yes (≥44) | — |
| Type: Community Event | `type-event` | event form | 342×56 | yes (≥44) | — |
| Type: Safety Warning | `type-safety` | panelParams.openSafetyReport + setActivePanel('map') | 342×56 | yes (≥44) | — |
| Type: Petition Draft | `type-petition` | petition form | 342×56 | yes (≥44) | — |
| Poll question | `f-q` | text | 342×44 | yes (≥44) | — |
| Poll option field | `f-option` | text | 290×44 | yes (≥44) | — |
| Remove option | `f-option-remove` | remove option n | 44×44 | yes (≥44) | — |
| + Add option | `f-option-add` | add option | 102×44 | yes (≥44) | — |
| Poll end | `f-pe` | datetime | 342×44 | no (≥24) | — |
| Back | `step-back` | step 1 | 91×48 | yes (≥44) | — |
| Submit (Create Poll / Post Request …) | `compose-submit` | insert post / petition draft | 189×48 – 259×48 | yes (≥44) | — |
| Petition success: Close | `petition-done` | close composer | 342×44 | yes (≥44) | — |
| Menu scrim | `menu-scrim` | close menu | 390×844 | no (≥24) | — |
| Menu: Copy link | `menu-copy-link` | copy /s/post link | 254×48 | yes (≥44) | — |
| Menu: Copy embed code | `menu-embed` | onEmbed | 254×48 | yes (≥44) | — |
| Menu: Report | `menu-report` | report dialog (signup_to_report for guests) | 254×48 | yes (≥44) | — |
| Menu: Hold for review | `menu-hold` | moderation hold | 254×48 | yes (≥44) | — |
| Menu: Remove… | `menu-remove` | remove confirm | 254×48 | yes (≥44) | — |
| Menu: Edit in admin | `menu-edit-admin` | open /moderation focused post | 254×48 | yes (≥44) | — |
| Back to Feed | `detail-back` | leave post detail | 69×44 | yes (≥44) | — |
| Author name | `author-profile` | open AppreciationSheet (feed-post-card.tsx:355) | 79×24 | no (≥24) | — |
| Follow | `follow` | onFollow / onUnfollow | 52×24 | no (≥24) | — |
| Opt In | `opt-in` | onOptIn (spots left shown) | 96×44 | yes (≥44) | — |
| Share | `share` | onShare: native share or copy link | 82×44 – 119×44 | yes (≥44) | — |
| Comment Reply | `comment-reply` | open reply field | 49×32 | no (≥24) | — |
| Comment Edit | `comment-edit` | edit own comment | 39×32 | no (≥24) | — |
| Comment Delete | `comment-delete` | delete confirm | 54×32 | no (≥24) | — |
| Show more comments | `comments-more` | load more | 190×32 | no (≥24) | — |
| Comment field | `comment-input` | text | 220×44 – 331×44 | yes (≥44) | — |
| Send comment | `comment-send` | post comment | 44×44 | yes (≥44) | — |
| Edit: text | `edit-text` | text | 342×78 | yes (≥44) | — |
| Edit: What changed? | `f-rs` | text | 342×44 | no (≥24) | — |
| Edit Cancel | `edit-cancel` | close dialog | 176×44 | yes (≥44) | — |
| Save changes | `edit-save` | update with version token | 174×44 | yes (≥44) | — |
| Close (gone/removed/error) | `edit-close` | close dialog | 308×44 | yes (≥44) | — |
| Conflict choice | `conflict-choice` | keep mine / use current / combine | 342×54 – 342×70 | yes (≥44) | — |
| Continue | `conflict-continue` | apply choice | 174×44 | yes (≥44) | — |
| Sheet scrim | `sheet-scrim` | close sheet | 390×844 | no (≥24) | swipe-down-to-close: tap scrim or × |
| Sheet handle (button) | `sheet-handle` | cycle half ↔ full | 390×44 | yes (≥44) | drag the sheet; tap the handle instead (SC 2.5.7) |
| Sheet × | `sheet-close` | close sheet | 44×44 | yes (≥44) | — |
| Section list: Feed | `section-feed` | sub-tab feed | 358×48 | yes (≥44) | — |
| Section list: Events | `section-events` | sub-tab events | 358×48 | yes (≥44) | — |
| Section list: Businesses | `section-businesses` | sub-tab businesses | 358×48 | yes (≥44) | — |
| Section list: Organizations | `section-organizations` | sub-tab organizations | 358×48 | yes (≥44) | — |
| Section list: Petitions | `section-petitions` | sub-tab petitions | 358×48 | yes (≥44) | — |
| Section list: Messages | `section-messages` | sub-tab messages | 358×48 | yes (≥44) | — |
| Section list: Impact | `section-impact` | show impact figures view | 358×48 | yes (≥44) | — |
| Request text | `f-request` | text | 272×78 | yes (≥44) | — |
| Category toggle | `f-category` | toggle category | 56×44 – 90×44 | yes (≥44) | — |
| Seeker limit | `f-cap` | number | 272×44 | no (≥24) | — |
| Add a photo | `f-photo` | image picker | 130×44 | yes (≥44) | — |
| Drawer/side nav: Resource Map | `nav-map` | setActivePanel('map') | 239×48 | yes (≥44) | — |
| Drawer: Browse Programs | `nav-search` | setActivePanel('programs') | 239×48 | yes (≥44) | — |
| Drawer: Get Help | `nav-wand` | setActivePanel('wizard') | 239×48 | yes (≥44) | — |
| Drawer: AI Assistant | `nav-chat` | setActivePanel('chat') | 239×48 | yes (≥44) | — |
| Drawer: Community & Messages | `nav-news` | setActivePanel('feed') | 239×48 | yes (≥44) | — |
| Drawer: Overview | `nav-home` | setActivePanel('overview') | 239×48 | yes (≥44) | — |
| Drawer: Documents & Forms | `nav-folder` | setActivePanel('documents') (member roles only) | 239×48 | yes (≥44) | — |
| Drawer: Settings | `nav-gear` | setActivePanel('settings') | 239×48 | yes (≥44) | — |
| Guest action (opt in / vote / sign / check in) | `signup-to-act` | sign-up-to-act dialog | 168×44 | yes (≥44) | — |
| Like (guest) | `signup-to-act-like` | sign-up-to-act dialog (feed-panel.tsx:2227) | 119×44 | yes (≥44) | — |

### Variant C
| element | `data-control` | action | size WxH px (min–max across frames) | primary? | tap alternative to drag |
|---|---|---|---|---|---|
| Top bar ☰ | `shell-menu` | open navigation drawer (shell B) | 44×44 | yes (≥44) | — |
| Top bar avatar | `shell-avatar` | open drawer, account section | 44×44 | yes (≥44) | — |
| Digest: All figures | `impact-all` | expand / collapse every figure | 57×44 – 84×44 | yes (≥44) | — |
| Quick update field | `composer-input` | expand inline composer | 246×44 – 422×82 | yes (≥44) | — |
| Inline composer type chip | `type-chip` | expand inline form for that type (Safety → map) | 135×44 – 212×44 | yes (≥44) | chip row scrolls; tap after scroll |
| Ranked / Recent | `rank` | onRankModeChange (feed-chrome.tsx:55) | 60×32 – 127×32 | no (≥24) | — |
| Filter chip (All / Following / My Posts / Announcements) | `filter` | onFilterChange (feed-chrome.tsx:74) | 41×36 – 141×36 | no (≥24) | chip row scrolls; tap after scroll |
| Safety-alert strip item | `safety-alert` | setActivePanel('map') (safety-strip.tsx:48) | 272×44 – 448×58 | yes (≥44) | — |
| Author name | `author-profile` | open AppreciationSheet (feed-post-card.tsx:355) | 57×24 – 229×24 | no (≥24) | — |
| Follow | `follow` | onFollow / onUnfollow | 44×24 – 62×24 | no (≥24) | — |
| Post ⋯ | `post-menu` | open actions menu (post-card-actions.tsx:57) | 44×44 | yes (≥44) | — |
| Opt In | `opt-in` | onOptIn (spots left shown) | 96×44 | yes (≥44) | — |
| Like | `like` | onLike (aria-pressed) | 82×44 – 141×44 | yes (≥44) | — |
| Comments | `comments` | open comment thread | 82×44 – 141×44 | yes (≥44) | — |
| Share | `share` | onShare: native share or copy link | 82×44 – 141×44 | yes (≥44) | — |
| Check in early | `event-checkin` | open check-in sheet | 127×44 | yes (≥44) | — |
| View on map | `event-map` | setActivePanel('map') with focus | 144×44 | yes (≥44) | — |
| Poll option | `poll-vote` | cast vote | 246×44 – 422×44 | yes (≥44) | — |
| "Edited" label | `edited-history` | onAction('history') | 36×24 – 55×24 | no (≥24) | — |
| Sign petition | `petition-sign` | onSignPetition (feed-post-card.tsx:478) | 220×44 – 396×44 | yes (≥44) | — |
| Linked resource | `linked-resource` | open resource on map | 246×44 – 422×44 | yes (≥44) | — |
| Load more posts | `load-more` | fetch next page | 272×44 – 448×44 | yes (≥44) | — |
| Pinned: Share a quick update | `pinned-share` | scroll to + expand inline composer | 288×48 – 358×48 | yes (≥44) | — |
| Top bar Sign in | `shell-signin` | link to /login | 71×44 | yes (≥44) | — |
| Guest banner: Create free account | `shell-guest-signup` | link to /signup | 117×32 | no (≥24) | — |
| Guest create-account card | `guest-create-account` | link to /signup (feed-panel.tsx:2458) | 246×44 – 422×44 | yes (≥44) | — |
| Guest action (opt in / vote / sign / check in) | `signup-to-act` | sign-up-to-act dialog | 168×44 – 396×44 | yes (≥44) | — |
| Like (guest) | `signup-to-act-like` | sign-up-to-act dialog (feed-panel.tsx:2227) | 82×44 – 141×44 | yes (≥44) | — |
| Pinned: Create free account | `pinned-create-account` | link to /signup | 288×48 – 358×48 | yes (≥44) | — |
| Pinned: Sign in to post | `pinned-signin` | link to /login | 358×48 | yes (≥44) | — |
| Retry | `feed-retry` | refreshFeed() | 308×44 | yes (≥44) | — |
| Empty: General Update | `empty-create` | open composer with General Update | 300×44 | yes (≥44) | — |
| Add photo | `composer-photo` | PostImagePickerField | 44×44 | yes (≥44) | — |
| Post | `composer-post` | handleCreatePost (general) | 264×44 | yes (≥44) | — |
| Collapse composer × | `composer-collapse` | collapse to one line | 44×44 | yes (≥44) | — |
| Poll question | `f-q` | text | 316×44 | yes (≥44) | — |
| Poll option field | `f-option` | text | 264×44 | yes (≥44) | — |
| Remove option | `f-option-remove` | remove option n | 44×44 | yes (≥44) | — |
| + Add option | `f-option-add` | add option | 102×44 | yes (≥44) | — |
| Poll end | `f-pe` | datetime | 316×44 | no (≥24) | — |
| Submit (Create Poll / Post Request …) | `compose-submit` | insert post / petition draft | 246×48 – 316×48 | yes (≥44) | — |
| Petition success: Close | `petition-done` | close composer | 316×44 | yes (≥44) | — |
| Menu scrim | `menu-scrim` | close menu | 390×844 | no (≥24) | — |
| Menu: Copy link | `menu-copy-link` | copy /s/post link | 254×48 | yes (≥44) | — |
| Menu: Copy embed code | `menu-embed` | onEmbed | 254×48 | yes (≥44) | — |
| Menu: Report | `menu-report` | report dialog (signup_to_report for guests) | 254×48 | yes (≥44) | — |
| Menu: Hold for review | `menu-hold` | moderation hold | 254×48 | yes (≥44) | — |
| Menu: Remove… | `menu-remove` | remove confirm | 254×48 | yes (≥44) | — |
| Menu: Edit in admin | `menu-edit-admin` | open /moderation focused post | 254×48 | yes (≥44) | — |
| Comment Reply | `comment-reply` | open reply field | 49×32 | no (≥24) | — |
| Comment Edit | `comment-edit` | edit own comment | 39×32 | no (≥24) | — |
| Comment Delete | `comment-delete` | delete confirm | 54×32 | no (≥24) | — |
| Show more comments | `comments-more` | load more | 190×32 | no (≥24) | — |
| Comment field | `comment-input` | text | 194×44 – 264×44 | yes (≥44) | — |
| Send comment | `comment-send` | post comment | 44×44 | yes (≥44) | — |
| Dialog × | `dialog-close` | close dialog | 44×44 | yes (≥44) | — |
| Edit: text | `edit-text` | text | 334×78 | yes (≥44) | — |
| Edit: What changed? | `f-rs` | text | 334×44 | no (≥24) | — |
| Edit Cancel | `edit-cancel` | close dialog | 172×44 | yes (≥44) | — |
| Save changes | `edit-save` | update with version token | 170×44 | yes (≥44) | — |
| Close (gone/removed/error) | `edit-close` | close dialog | 300×44 | yes (≥44) | — |
| Conflict choice | `conflict-choice` | keep mine / use current / combine | 334×54 – 334×70 | yes (≥44) | — |
| Continue | `conflict-continue` | apply choice | 170×44 | yes (≥44) | — |
| Drawer scrim | `drawer-scrim` | close drawer | 390×844 | no (≥24) | swipe-to-close has this tap alternative |
| Drawer × | `drawer-close` | close drawer | 44×44 | yes (≥44) | — |
| Drawer/side nav: Resource Map | `nav-map` | setActivePanel('map') | 239×48 – 304×48 | yes (≥44) | — |
| Drawer: Browse Programs | `nav-search` | setActivePanel('programs') | 239×48 – 304×48 | yes (≥44) | — |
| Drawer: Get Help | `nav-wand` | setActivePanel('wizard') | 239×48 – 304×48 | yes (≥44) | — |
| Drawer: AI Assistant | `nav-chat` | setActivePanel('chat') | 239×48 – 304×48 | yes (≥44) | — |
| Drawer: Community & Messages | `nav-news` | setActivePanel('feed') | 239×48 – 304×48 | yes (≥44) | — |
| Drawer sub-item: Feed | `nav-section-feed` | feed sub-tab feed + close drawer | 193×44 – 258×44 | yes (≥44) | — |
| Drawer sub-item: Events | `nav-section-events` | sub-tab events (alias #events) | 193×44 – 258×44 | yes (≥44) | — |
| Drawer sub-item: Businesses | `nav-section-businesses` | sub-tab businesses | 193×44 – 258×44 | yes (≥44) | — |
| Drawer sub-item: Organizations | `nav-section-organizations` | sub-tab organizations | 193×44 – 258×44 | yes (≥44) | — |
| Drawer sub-item: Petitions | `nav-section-petitions` | sub-tab petitions | 193×44 – 258×44 | yes (≥44) | — |
| Drawer sub-item: Messages | `nav-section-messages` | sub-tab messages | 193×44 – 258×44 | yes (≥44) | — |
| Drawer: Overview | `nav-home` | setActivePanel('overview') | 239×48 – 304×48 | yes (≥44) | — |
| Drawer: Documents & Forms | `nav-folder` | setActivePanel('documents') (member roles only) | 239×48 – 304×48 | yes (≥44) | — |
| Drawer: Settings | `nav-gear` | setActivePanel('settings') | 239×48 – 304×48 | yes (≥44) | — |
| Request text | `f-request` | text | 246×78 | yes (≥44) | — |
| Category toggle | `f-category` | toggle category | 56×44 – 90×44 | yes (≥44) | — |
| Seeker limit | `f-cap` | number | 246×44 | no (≥24) | — |
| Add a photo | `f-photo` | image picker | 130×44 | yes (≥44) | — |
| Header: Post | `header-share` | expand inline composer | 86×44 | yes (≥44) | — |

## Tap counts (signed-in member, starting on the Feed at 390×844)

| task | A | B | C |
|---|---|---|---|
| Like a post | 1 | 1 | 1 |
| Comment | 2 (Comments → Send) | 2 (row → Send) | 2 (Comments → Send) |
| Vote in a poll / sign a petition / opt in | 1 | 2 (row → action) | 1 |
| Post a quick update | 3 (Create post → General Update → Post Update) | 3 (New post → General Update → Post Update) | 2 (field → Post) |
| Create a poll | 3 (Create post → Community Poll → Create Poll) | 3 | 2 (Poll chip → Create Poll) |
| Safety warning (hands off to the map) | 2 | 2 | 1 |
| Edit own post | 3 (⋯ → Edit → Save changes) | 3 | 3 |
| Switch to Petitions | 1 (after a sideways scroll at ≤390) | 2 (Feed ▾ → Petitions) | 2 (☰ → Petitions) |
| See every impact figure | 1 | 2 (Feed ▾ → Impact) | 1 |

## Capability coverage

| capability (source) | A | B | C |
|---|---|---|---|
| 6 sub-tabs (`feed-panel.tsx:2265`) | sticky tab row | "Feed ▾" section sheet | drawer sub-items |
| Ranked / Recent, 4 filters (`feed-chrome.tsx:55,74`) | segmented + chips row | chips row + sort button | segmented + chips row |
| Quick update, photo (`feed-panel.tsx:190,375`) | sheet: General Update | step 2: General Update | inline field + photo button |
| 8 post types incl. petition success (`post-type-wizard.tsx:108,333`) | sheet step 1 → 2, success in sheet | full-screen steps, success view | type chips expand inline, success inline |
| Link resource / seeker limit / notify nearby (`feed-panel.tsx:424,474`) | in the type's form (request/offer/resource) | same | same |
| Safety warning → map (`feed-panel.tsx:515`) | type row | type row | amber chip |
| Like / comments / share / embed | card bar / ⋯ menu (embed) | row bar / ⋯ popover | card bar / ⋯ popover |
| Follow, author appreciation sheet, "Edited" → history | name row on the card | post view | name row on the card |
| Opt in, poll vote, sign, event check-in, linked resource | on the card | post view | on the card |
| Author opt-in management (accept / decline / complete / review / unblock) | on the author's own card (unchanged component) | post view | on the card |
| ⋯ menu: edit, history, copy link, embed, report, delete; staff: hold, remove, restore, edit in admin | sheet | anchored popover | anchored popover |
| Edit dialog: form, loading, error, gone, removed; conflict; history | full sheets | full-screen views | centred dialogs |
| Comments: reply, edit, delete, hide/unhide, show more, send | half sheet | post view | inline in card |
| Safety strip, guest create-account card (`feed-panel.tsx:2458`), sign-up-to-act | strip at top of list; on phones the guest card becomes the pinned "Create free account" button (three identical prompts stacked at 320 otherwise), in-list on landscape/desktop | top of list | below the digest |
| Loading / error + Retry / empty | in list | in list | in list |
| Community impact (PR #251) | expandable strip + desktop rail | "Impact" section | digest header |

Moderation items appear only on other members' posts. The menu frame shows a moderator on someone else's post, because self-moderation is refused (`failSelfModeration`). An author sees Edit, View edit history, Copy link, Copy embed code and Delete.

## Reflow at 320

All 80 frames, including every 320×568 frame, have `scrollWidth ≤ clientWidth`. Sideways scrolling happens only inside the intended chip and tab rows (`overflow-x-auto`), and every item in those rows can also be reached by tapping after a scroll. There is no map canvas on this page, so there is no exemption.

## Self-check (Playwright, chromium, `file://`, exact viewport, DPR 1)

| variant | frames | overflow pass/fail | targets pass/fail | contrast pass/fail | overlapping visible controls |
|---|---|---|---|---|---|
| A | 26 | 26/0 | 1234/0 | 2265/0 | 0 |
| B | 27 | 27/0 | 651/0 | 1183/0 | 0 |
| C | 27 | 27/0 | 1694/0 | 3598/0 | 0 |

Targets: primary controls must be at least 44×44 and every `[data-control]` at least 24×24 (items scrolled out of a sideways row are skipped). Contrast is checked for every text node against its composited background. For overlap, a control counts as visible when it is topmost at its centre. Each visible control's box is clipped to its scrolling ancestors, and any pair of visible controls whose boxes intersect by more than 1×1 px fails. A dialog scrim is meant to sit under its sheet, so pairs that include a `*-scrim` control are not counted (8 such pairs in A’s menu frame, where the sheet is shorter than the screen).

By eye: 23 screenshots viewed. The fixes made after viewing were: author meta wrapped to four lines at 320, so Follow moved inline after the name and the role shows only for staff; the popover menus are anchored to the tapped ⋯; C’s expanded composer scrolls into view; English "spots left" is isolated as `dir=ltr` in the Arabic frame; the post view hides the filter row; and A’s guest frame dropped a third duplicate create-account prompt.

## Trade-offs

- **A.**
  - For: it is closest to today, so the builder changes the least: the wizard's `h-[92vh]` sheet becomes the approved motion sheet, and the inline card moves to the pinned button.
  - For: every reaction is one tap.
  - For: impact costs one line until it is opened.
  - Against: at 390 and below, "Petitions" and "Messages" are off-screen in the tab row until it is scrolled.
  - Against: a quick update takes 3 taps instead of 2.
- **B.**
  - For: it is the densest, showing about 5 posts per screen against 1.5 in A at 390.
  - For: the detail pane uses landscape and desktop well.
  - For: the composer can never be lost behind a keyboard, because it is a full screen.
  - Against: voting, signing and opting in each cost an extra tap.
  - Against: photos and poll bars are invisible until a post is opened.
  - Against: sections are hidden behind a picker.
  - Against: impact is a whole section few people will open.
- **C.**
  - For: posting is fastest, at 1–2 taps.
  - For: impact is always visible.
  - For: the digest reads well for first-time members.
  - Against: grouping by type reorders the ranked feed (`ranked_feed_v2` order holds only within a section, and live inserts land in their section, not at the top).
  - Against: the sub-tabs move into the drawer, 2 taps away.
  - Against: the digest header uses about 190px at 320×568 before the first post.
  - Against: the headings ("Neighbors asking", …) are new strings in 14 locales.
  - Against: the inline form’s submit button is not pinned, so on 320×568 the member scrolls to reach it.

## Recommendation

**A.** It is the only variant that keeps every existing action one tap from the card and keeps the ranked order intact. It reuses both owner-approved pieces as they are: the shell B top bar and the motion sheet with its tap-to-cycle handle. It also gives impact a home that costs one line on the smallest phone. The two changes it makes are both mechanical: the sticky 44px tab row and the pinned "Create post". C's inline type chips are the strongest idea from the other two. If the owner wants posting faster, they can be added to A's sheet header later without changing the structure.

## New strings needed by any variant (English in the mockups)

These have no dictionary key yet: "Create post" / "New post", "Sign in to post", "Sign petition" (exists as `petitionsT('sign')`), "Check in early" and "View on map" (event-member dictionary), "Add a photo", "N of M spots left" (`spotsLeftText`), "Post actions", "Impact" (B), "All figures" / "Fewer" (C), and C's section headings. The `ar` and `hmn` frames therefore show these few in English. Opt-in labels come from `i18n-feed-optins.ts`, which the mockup did not load, so "Opt In" also appears in English in those frames.
