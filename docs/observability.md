# FEED Platform — Observability

## Overview

FEED is open-source and privacy-first: application telemetry stays on FEED's own
infrastructure. Every persisted signal lands in the project's Supabase `app_logs`
table; no third-party telemetry vendor (error tracker, analytics or RUM SDK)
receives app or user data, and the CSP allows no analytics host.

| Layer | Mechanism | Destination |
|---|---|---|
| Structured logs | `logger.debug/info` (console JSON) | Server/browser console only |
| Persisted failures | `logger.warn` / `logger.error` | `app_logs` (browser via `/api/client-log`, server via service role) |
| **Persisted wide events (W0.2)** | `withMetric` → `app_logs` (`<op>.complete` / `<op>.error` + `duration_ms` + `user_id`) | Supabase — queryable p50/p95/p99 + regression alerts |
| Named product events | `logEvent(name, attrs)` → `app_logs` (info) | Supabase |
| Uncaught server errors | `src/instrumentation.ts` `onRequestError` → one `request.error` row | Supabase |
| Uncaught client errors | `app/error.tsx`, `app/(admin)/error.tsx`, `global-error.tsx`, `PanelErrorBoundary`, window `error` / `unhandledrejection` capture | Supabase |
| RPC database time | weekly `pg_stat_statements` snapshot → `app_query_stats_weekly` | Supabase |

**Map provider (Mapbox) — known third-party data flow.** The `<Map>` in `components/map/map-view.tsx` sets `performanceMetricsCollection={false}`, which stops mapbox-gl's performance-metrics event. mapbox-gl 3.18.0 still makes one session request to `api.mapbox.com` and sends three events to `events.mapbox.com` from every browser that opens the map. Each request's URL carries FEED's public Mapbox access token, and like any request it exposes the viewer's IP address and user agent to Mapbox:

| Event | When | Payload (besides `event`, `created` timestamp) | Can FEED turn it off? |
|---|---|---|---|
| `map.auth` (GET `api.mapbox.com/map-sessions/v1?sku=…&access_token=…`) | once per map load | no body — the URL carries the billing `sku` session token and the access token | No — protected by Mapbox's terms of service (the library marks the code as not to be modified) |
| `map.load` | once per map instance | `sdkIdentifier`, `sdkVersion`, `skuId`, `skuToken` (billing session token), `userId` = an anonymous device id | No — Mapbox's terms of service require it for metered billing (the library marks the code as not to be modified) |
| `style.load` | each time a style loads | `mapInstanceId` (random per map instance), `eventId` (counter), `style` (the full style URL, `mapbox://styles/mapbox/streets-v12`), `importedStyles` | No — there is no option for it |
| `appUserTurnstile` | at most once per day per device | `sdkIdentifier`, `sdkVersion`, `skuId`, `enabled.telemetry: false`, `userId` = the same anonymous device id | No — there is no option for it |

The three `events.mapbox.com` events are POSTs. The anonymous device id is a random UUID that mapbox-gl keeps in the browser's `localStorage` and regenerates after 24 hours. None of these requests carries FEED account data, coordinates, or search text. FEED does not patch the library. Replacing Mapbox is the next objective ("remove third-party data flows"), which closes this flow entirely.

**Persisted wide events**: `withMetric` writes exactly one row to `public.app_logs` per outcome — an `info` row (`${operation}.complete`) on success and an `error` row (`${operation}.error`) on failure — each carrying `duration_ms` and a server-derived `user_id`. These rows are SQL-queryable, so latency percentiles and regressions are computable in-database (see below).

**`logger.info` vs `logEvent`**: `logger.info` is console-only (lost in the browser). Use `logEvent(name, attrs)` for a named product event that must be stored; it writes one `info` row through the same sink.

## Closed event vocabulary (`/api/client-log`)

`src/lib/event-registry.ts` holds `EVENT_REGISTRY`: event name → allowed label keys. The browser sink route:

- rejects an event name that is not in the registry (`400 unknown_event`, nothing persisted);
- keeps only that event's registered label keys, with flat primitive values (strings ≤ 200 chars); other keys are dropped;
- keeps `error_code` / `error_name` / `error_message` only on `error`-level rows, with `error_message` capped at 120 characters;
- stamps `_source: 'client'` and derives `user_id` from the cookie session;
- rate-limits per client IP (120/min) from the platform-set `x-real-ip` / `x-forwarded-for`; caller-supplied headers such as `x-federation-instance` do not affect the budget. **Trust assumption:** Vercel overwrites `x-real-ip` and `x-forwarded-for` with the connecting client's address, so a caller cannot choose its own key. A self-hosted deployment must put a reverse proxy in front that does the same (overwrite, never append-to, those headers); otherwise the limit is keyed on caller-supplied text.

The server sink (`logger.warn` / `logger.error` / `withMetric` / `logEvent` on the server, and `request.error`) runs the same `sanitizeClientEvent` check before inserting: an unregistered event writes no row, and only registered keys survive.

The registry was sourced from every static event name in `apps/web/src` (logger, withMetric `<op>.complete/.error`, privilegedRpc/privilegedFetch ops, logEvent) plus every distinct `app_logs.event` in production over the prior 30 days. Label keys exclude personal and free-text fields (user ids, emails, addresses, viewport bounds, file paths, raw query text). `src/lib/__tests__/event-registry.test.ts` re-scans the source on every test run and fails when an emitted event is missing — **add the registry entry in the same PR that first emits an event.**

## Error codes

`serializeError` (`src/lib/with-metric-core.mjs`) normalizes any thrown value for persisted rows: Supabase/PostgREST `{ code, message }` objects (which are not `Error` instances) become `error_code` = the SQLSTATE / PostgREST code and a capped `error_message`; an `Error` without a `code` uses its `name`. `privilegedRpc` carries the RPC's SQLSTATE on its wrapper error, so a denied admin call records `error_code: '42501'`. Stacks stay in the console.

---

## Persisted wide-event schema (`public.app_logs`)

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | PK |
| `created_at` | timestamptz | insert time (retention key) |
| `level` | text | `info` = completion, `warn`/`error` = failure/outcome |
| `event` | text | `${operation}.complete` / `${operation}.error` / warn-error message |
| `context` | jsonb | flat attrs (no PII); `_source:'client'` tag on browser-origin rows |
| `request_id` | text | correlation id (I4) — see below |
| `duration_ms` | integer (nullable) | wall-clock of the instrumented op (added W0.2) |
| `user_id` | uuid (nullable) | **server-derived** actor id, never client-trusted (added W0.2) |

`duration_ms`/`user_id` are additive and nullable. `user_id` is stamped inside `/api/client-log` from the cookie session (`deriveUserId`), never read from the request body.

### Persistence path (exactly once — I1)
- **Client** (all 20 `withMetric` call sites are `'use client'`): `withMetric` → `sinkToSupabase('info'|'error', …, duration_ms)` → `POST /api/client-log` (keepalive) → route derives `user_id` and inserts. One row per outcome; success never also writes an error row and vice-versa.
- **Server** `logger.warn`/`logger.error`: direct service-role insert; `request_id` read from `next/headers` `x-request-id` when a request scope is active (or pinned via `logger.error(..., { requestId })`).

## Request correlation (I4)

`apps/web/src/proxy.ts` (the Next.js 16 middleware) reads an inbound `x-request-id` or mints `crypto.randomUUID()`, forwards it on the request headers, and echoes it on every response. The logger reads it via `next/headers`, and `onRequestError` (`src/instrumentation.ts`) writes it as the `request.error` row's `request_id` — so one server request is traceable across every `app_logs` row it produced. Client-side, `privilegedRpc` / `privilegedFetch` and the post-photo upload (`lib/post-image-upload.ts`) mint one id with `newRequestId()` and send it as `x-request-id` to the RPC / edge function.

## Uncaught errors (I5)

- **Server**: `src/instrumentation.ts` exports `onRequestError`. Next.js calls it once per uncaught server error; it writes one `request.error` row with `request_id`, the route **pattern** (`/s/post/[id]`, never the concrete URL), `route_type`, `method`, the Next.js `digest`, and `error_code`. The raw message is not persisted.
- **Client**: `app/error.tsx` (`app.error.boundary`), `app/(admin)/error.tsx` (`admin.error.boundary`), `app/global-error.tsx` (`global-error.boundary`) and the panel `PanelErrorBoundary` in `app/page.tsx` (`panel.error.boundary`) each persist one error row. `src/lib/client-error-capture.ts`, installed once in `app/providers.tsx`, records window `error` (`client.window.error`) and `unhandledrejection` (`client.unhandled_rejection`), de-duplicated (same message at most once per 60 s, at most 20 per page session; `AbortError` rejections skipped).

## Retention (I6)

pg_cron job `app_logs_retention_30d` runs daily (03:17 UTC) and deletes only `app_logs` rows older than 30 days, bounding the table (it held 105k rows from a past error incident).

## Database-written events (pg_cron jobs)

These rows are inserted by SQL, not by the browser, so they are not in `src/lib/event-registry.ts` (that registry is the allowlist for `/api/client-log`).

| Event | Job (schedule, UTC) | Rows |
|---|---|---|
| `events.generate.nightly` / `events.generate.skipped` / `events.generate.watchdog` | `events_generate_nightly` (03:37), `events_generate_watchdog` (15:37) | One per run; watchdog only when no successful run in 26 h. See `20261023000000`. |
| `safety_alerts.expire` | `safety_alerts_expire` (every 5 min) | Only when a run expired ≥ 1 alert (`info`, `context.expired`) or failed (`error`, `context.error_code`). See [safety-alerts.md](safety-alerts.md). |

## Operator queries & alerts (committed in migration `20260928000000_observability_wide_events.sql`)

All three are `service_role`-only (mirrors `app_logs` grants). Run via the Management API SQL endpoint / ops layer.

**Latency percentiles (I2)** — p50/p95/p99 `duration_ms` by operation over a window:
```sql
select * from public.app_logs_latency_percentiles(interval '24 hours');
-- → operation, samples, p50_ms, p95_ms, p99_ms
```

**Regression alert (I3)** — flags any op whose current-window p95 exceeds its prior-window p95 by ≥ factor; returns zero rows when all within band:
```sql
-- defaults: 1.5x growth, 1h current vs preceding 24h, ≥5 samples each window
select * from public.app_logs_latency_regressions();
-- tune: app_logs_latency_regressions(2.0, interval '30 min', interval '12 hours', 10)
```
Defaults chosen so a single slow outlier or a cold-start burst cannot trip it; parameters let the ops layer self-calibrate as a baseline accrues.

---

## `withMetric` contract

```typescript
// apps/web/src/lib/logger.ts — signature and argument order are a stable contract
export async function withMetric<T>(
  operation: string,
  attrs: Record<string, string | number | boolean | null>,
  fn: () => Promise<T>,
  explicitRequestId?: string
): Promise<T>
```

**Behaviour:**

- On success — console `info` entry plus exactly one persisted `info` row `${operation}.complete` with `attrs` and `duration_ms`. Returns `fn()`'s value unchanged.
- On error — console `error` entry plus exactly one persisted `error` row `${operation}.error` with `attrs`, `error_code` (SQLSTATE when present) and a capped `error_message`. Re-throws the error unchanged.
- `duration_ms` is `Math.round(performance.now() - start)` — integer milliseconds.
- `explicitRequestId` pins the row's `request_id` (used by `privilegedRpc` / `privilegedFetch`); omitted, the browser mints a per-op id and the server reads the proxy-stamped header.

**Supabase builder note**: Supabase query builders are `PromiseLike` (thenable) but not full `Promise` instances. Wrap them with `async () => await builder` to satisfy `withMetric`'s `() => Promise<T>` signature.

**Attrs rules:**
- All values must be flat primitives: `string | number | boolean | null`.
- No PII. Use lengths, counts, category labels, template IDs — never content, names, addresses, or user ids (`app_logs.user_id` is already derived server-side).
- Every key must be listed for the event in `EVENT_REGISTRY`, or the client-log route drops it.

---

## Admin → member navigation

Every admin page shows one **Back to feed** link (the bar in `app/(admin)/layout.tsx`), and admin rows offer **View …** links that open an item's member page in one reused `feed-preview` tab (`components/admin/member-view-link.tsx`). Every click or auxclick (middle-button) activation persists exactly one row; a context-menu "Open in new tab" fires neither event and writes no row. These two events carry no entity ids or personal data:

| Event | Labels | Values |
|---|---|---|
| `admin.nav.back_to_feed` | `source` | `admin_bar` |
| `admin.nav.member_view` | `kind`, `source`, `view` | `kind`: `post` · `organization` · `business` · `resource` · `event` · `map_focus`; `source`: `reports_queue` · `held_posts` · `focused_post` (the single-post view an Edit in admin link opens) · `manage_resources` · `resources_queue` · `businesses` · `orgs_section` · `org_admin_profile` · `event_scheduler` · `org_admin_events` · `safety_alerts`; `view`: `page` (a `/s/…` page) · `feed` (`event`: the members' Events list) · `map` (`map_focus`) |
| `admin.nav.edit_in_admin` | `kind`, `source` | the member → admin direction: one row per click / middle-click of an **Edit in admin** link (`components/admin/admin-edit-link.tsx`, shown only to admins the admin screen will accept). `kind`: `post` · `safety_alert` · `resource` · `business` · `organization` · `event`; `source`: `map_popup` · `map_detail` (the map's resource side pane) · `resource_page` · `business_page` · `organization_page` · `showcase_row` (Community → Businesses row) · `organizations_row` (Community → Organizations row) · `post_page` · `feed_alert` (feed Active Alerts strip) · `feed_event_menu` (an event card's ⋯ menu in the feed) · `events_panel_menu` (an event card's ⋯ menu in the Events tab) · `feed_post_menu` (a post card's ⋯ menu in the feed); rows before Release 1 carry `feed_event` / `events_panel` (the standalone event-card link the menu replaced), rows before Release 2 carry `feed_post` (the standalone post-card footer link the menu replaced) |
| `admin.deeplink.load_failed` | `code`, `kind` | warn: the admin screen an **Edit in admin** link opened could not read the item (`post` · `safety_alert` · `event`); its `admin.deeplink.resolve` row is `not_found` |
| `admin.deeplink.resolve` | `kind`, `outcome`, `tab` | one row per followed **Edit in admin** link, written by the admin screen it opens (the tab that owns the kind; the shell when no shown tab will take it — `app/(admin)/moderation/admin-focus-session.ts`). `kind` as above, `unknown` for a malformed focus, or `tab` for a `?tab=` that names no tab of `/moderation` (a bookmark of the removed Settings placeholder, a typo; written once by the shell, which opens the default tab and drops the param — `app/(admin)/moderation/admin-tab-url.ts`); `outcome`: `found` · `not_found` (missing, not approved or not readable — and also when the viewer's tier shows the tab but cannot save that item, e.g. a resource admin on a business link) · `forbidden` (the viewer's tier does not show the owning tab) · `invalid` (malformed `focus`, a kind that screen never opens, or a `?tab=` that is not the kind's tab) · `abandoned` (the admin left before it resolved); `tab`: the admin tab (`manage` · `businesses` · `moderation` · `organizations` · `events` · `profile`), or `unknown` |
| `nav.deeplink.resolve` | `kind`, `outcome`, `panel` | one row per followed focus link (below). `kind`: the focus kind, or `unknown` when malformed; `outcome`: `found` · `not_found` · `invalid` · `abandoned` (the member left the panel before the focus settled — the Events tab before its list loaded, the map before the pin appeared — or, on the map, a newer link replaced it first); `panel`: the subtab when there is one (`events`), else the panel (`map`, `feed`, `chat` …) — a closed set, never the raw hash |

These navigation events were console-only (`logger.info`) and now persist through `logEvent` with their existing registered labels — `org_id` / `resource_id` are object ids (not personal data) kept for path analysis: `admin.shell.tab_switch` (`from_tab`, `org_id`, `to_tab`; `from_tab` is the tab that was showing), `admin.shell.org_switch` (`org_id`), `admin.resource.link.visit` (`resource_id`), `nav.subtab.switch` (`panel`, `subtab` — documents and petitions subtabs; the Community sections log `feed.section.open` since feed variant C), `nav.alias.resolve` (`panel`, `subtab` — an alias such as `events` resolved to its parent panel; the unregistered `input` label was dropped).

App shell navigation (`components/layout/feed-shell.tsx`, shell variant B): `nav.drawer.open` (`width_bucket`) — one row each time the ☰ drawer opens; `nav.panel.switch` (`panel`, `source`, `width_bucket`) — one row per panel switch from the drawer (`source: drawer`), the desktop side menu (`side_menu`) or a followed hash link / Back / Forward (`deeplink`). A `deeplink` row names the panel actually shown and is written once Documents access settles: a page load with a hash writes exactly one, and a refused `#documents` / `#forms` / `#applications` logs `panel: overview` (Home, where the viewer lands). `width_bucket` is the coarse screen-width class shared with the map (`xs` < 360, `sm` < 430, `md` < 768, `lg`); no ids, coordinates or typed text.

Community feed, variant C (`components/layout/feed-shell.tsx`, `components/panels/post-type-wizard.tsx`): `feed.section.open` (`section`, `source`) — one row per section entry tapped in the ☰ drawer (`source: drawer`) or the desktop side menu (`side_menu`); `section` is one of feed, events, businesses, organizations, petitions, messages. `feed.composer.open` (`post_type`, `width_bucket`) — one row per type chip tapped under the quick-update field; `post_type` is the chip (seeker_request, source_offer, resource, poll, event, petition, safety). No ids or typed text.

### Event writes from a feed card (Release 1)

An organization / platform admin can edit an event, add dates or cancel a date from the event card's ⋯ menu in the feed and the Events tab. Each save is the same single RPC the admin scheduler makes, through `privilegedRpc` (`lib/event-admin-rpc.ts`), so it persists the same ONE wide row — `admin.event.update.*`, `admin.event.add_dates.*`, `admin.occurrence.cancel.*` — now with a `surface` label: `admin` (the scheduler) or `feed_card` (a card menu). Opening the menu writes nothing.

| Event | Labels | Meaning |
|---|---|---|
| `events.card.edit_load_failed` | `code` | warn: "Edit event" could not read the event for its dialog (the admin sees a translated line under the ⋯ button) |
| `events.card.refresh_failed` | `code`, `surface` (`feed` · `events_tab`) | warn: after a save from a card, re-reading that one card failed; the save stands and the card keeps what it showed until the next load |

### Member deep links (hash scheme)

The member app is one page at `/`; the hash names the panel (`#feed`, `#map`, …) or an alias of a
panel + subtab (`#events` → feed / Events, `#messages`, `#forms`, `#businesses`, `#organizations`,
`#add-business`, … — `PANEL_ALIASES` in `components/layout/feed-shell.tsx`). A focus link adds one
item: `#<panel>?focus=<kind>:<uuid>`, kinds `event` · `resource` · `organization` · `business` ·
`safety_alert` (`lib/deep-link.ts`: `parseHash`, `buildFocusHash`; admin code builds them only through
`memberUrl` — `{ kind: 'event', id }` → `/#events?focus=event:<id>`, `{ kind: 'map_focus', focus }` →
`/#map?focus=<kind>:<id>`).

- The shell reads the hash on load and on every `hashchange` (a re-click in the reused `feed-preview`
  tab is one), opens the panel, and hands the focus to it as `panelParams.focus` only when that panel
  shows the kind (`FOCUS_CONSUMERS`: feed / events ← `event`; map ← `resource`, `organization`,
  `business`, `safety_alert`). It then rewrites the URL in place to `#<panel>`, so a reload does not
  focus again and the same link clicked again differs from the URL and fires a new `hashchange`.
- A malformed focus, an unknown kind, or a kind the panel does not show never changes the panel: it
  opens as `#<panel>` would and the shell writes one `nav.deeplink.resolve` row with `outcome=invalid`.
  A `?` with no `focus` parameter is ignored (it used to send the member to Chat), and prototype keys
  such as `#toString` resolve to Chat like any unknown panel.
- The panel that takes the focus writes the `found` / `not_found` row and clears the focus; if it unmounts
  with the focus still waiting it writes `abandoned`. Any in-app panel or subtab switch drops a focus no
  panel has taken yet, so each followed link writes exactly one row. The Events
  list reads itself again first (an already open list may predate the event), then scrolls the event's
  card into view, focuses it and rings it in lime-700 (4 s from the latest link, or until it loses focus;
  no smooth scroll or fade under reduced motion — the OS setting or FEED's own); an event the list does not show gets one polite status line.
- The map (`components/panels/map-panel.tsx`, `lib/map-focus.ts`) takes `resource`, `organization`,
  `business` and `safety_alert`. It reads the item by id under exactly the predicate of the layer that
  draws it (resource: approved + located; organization: active, non-business, located; business:
  approved, active, located; safety alert: live and `expires_at` > now — the expiry is re-checked on the
  row because RLS checks status only), flies to it at zoom 17 (above the cluster `maxZoom` 16, so a
  clustered pin becomes a leaf; instant under FEED's or the OS's reduced motion), and claims the camera
  so a later GPS fix or profile geocode does not move it. The whole lifecycle is `MapFocusSession`;
  the panel's effects only forward to it. `found` = the pin's id appears in its loaded layer within 8 s
  of the link arriving; its popup opens as a named dialog that takes focus (a resource is also
  selected, as a click on it would; the dialog has its own Close button, and Escape or Close returns
  focus to the marker). A resource that a visible business links to lands on that
  business's pin (the map draws one pin for the pair) and is logged as `kind=resource`. `not_found` =
  the by-id read returned nothing (or failed), or the 8 s deadline (counted from arrival, so a hung read
  also settles; the read is then aborted) passed first; the map shows one polite, translated line
  ("That place isn't on the map right now."). `abandoned` = the member left the map, followed a newer
  link, or dragged/zoomed the map during the flight, first. Every followed map link writes exactly one
  row; a layer that loads after a settle opens nothing.

"View in feed" funnel over the last 7 days (service role) — admin clicks on event links, then what
the followed links resolved to (an `invalid` focus on the Events panel counts here; `not_found` means
the event was not among the 50 listed when the link was followed):
```sql
select 'admin.nav.member_view' as step, context->>'source' as detail, count(*) as n
from public.app_logs
where event = 'admin.nav.member_view' and context->>'kind' = 'event'
  and created_at > now() - interval '7 days'
group by 1, 2
union all
select 'nav.deeplink.resolve', context->>'outcome', count(*)
from public.app_logs
where event = 'nav.deeplink.resolve' and context->>'panel' = 'events'
  and created_at > now() - interval '7 days'
group by 1, 2
order by 1, 3 desc;
```

Safety-alert map reads (`safety_alerts_in_view`): one call per settled pan/zoom (400 ms debounce),
one per 60 s while the map tab is visible, and one after a member places or edits an alert. Before
the 2026-10 fix (admin-nav PR-3) a new bounds object every render re-armed the debounce on every
render — about 1.5–2.5 calls a second per open map (pg_stat_statements: 139,348 calls vs 126 for
`resources_in_bounds`). Expected after deploy: a stationary open map drops from ~2/s to 1/60 s
(~100x fewer), and the ratio to `resources_in_bounds` falls from ~1,100:1 toward ~1–3:1. Measure
(record the counts at deploy, compare the deltas a day later):
```sql
select query, calls from pg_stat_statements
where query ilike '%safety_alerts_in_view%' or query ilike '%resources_in_bounds%'
order by calls desc;
```

"View on map" funnel over the last 7 days, by kind (service role) — admin clicks on map links, then
what the followed links resolved to on the map (`found` / `not_found` / `abandoned`; an `invalid` focus
on the map counts here too):
```sql
select 'admin.nav.member_view' as step,
       context->>'source' as kind_or_source, null as outcome, count(*) as n
from public.app_logs
where event = 'admin.nav.member_view' and context->>'view' = 'map'
  and created_at > now() - interval '7 days'
group by 1, 2
union all
select 'nav.deeplink.resolve', context->>'kind', context->>'outcome', count(*)
from public.app_logs
where event = 'nav.deeplink.resolve' and context->>'panel' = 'map'
  and created_at > now() - interval '7 days'
group by 1, 2, 3
order by 1, 2, 3;
```

Clicks over the last 7 days (service role):
```sql
select event,
       context->>'kind'   as kind,
       context->>'source' as source,
       count(*)           as clicks
from public.app_logs
where event in ('admin.nav.member_view', 'admin.nav.back_to_feed')
  and created_at > now() - interval '7 days'
group by 1, 2, 3
order by 1, 4 desc;
```

---

## Post editing (member writes)

Every post and comment write a member makes goes through `apps/web/src/lib/post-rpc.ts`: one `privilegedRpc` call per action, so each action persists exactly one `<op>.complete` or `<op>.error` row whose `request_id` is also the `x-request-id` the database saw (it joins a moderator's `admin_actions` row; author writes keep their own `post_revisions` / `post_comment_revisions` rows). Labels are ids and enums only — never post or comment text, never names.

| Event | Labels | Meaning |
|---|---|---|
| `feed.post.create.complete` / `.error` | `post_type`, `has_image`, `has_resource`, `lang`, `request_id` | `create_post` (composer, wizard, Programs "Share to feed"); `lang` = the member's app locale stored as `posts.lang` |
| `feed.post.edit.complete` / `.error` | `post_type`, `fields_count`, `has_reason`, `request_id`, `target_id` | `edit_post` with the version the dialog opened with; a stale version is an `.error` row with `error_code` `PT409` |
| `feed.post.edit.conflict` | `post_type`, `resolution` | the edit-conflict comparison was resolved: `keep_mine` · `take_theirs` · `combine` |
| `feed.post.delete.complete` / `.error` | `post_type`, `request_id`, `target_id` | `delete_own_post` (soft delete) |
| `feed.post.history.open` | `post_type`, `revision_count`, `target` | the public edit history was opened (`target` `post` · `comment`) |
| `feed.post.revision.redact.complete` / `.error`, `feed.comment.revision.redact.complete` / `.error` | `has_reason`, `request_id`, `target_id` | private details removed from a past version (author, or a platform admin with a reason — that branch also writes `admin_actions`) |
| `feed.comment.edit.complete` / `.error`, `feed.comment.delete.complete` / `.error` | `request_id`, `target_id` | `edit_comment` / `delete_own_comment` |
| `admin.comment.hide.complete` / `.error` | `action` (`comment.hide` · `comment.unhide`), `request_id`, `target_id` | `admin_set_comment_hidden` (moderators; one `admin_actions` row) |

Conflict rate (edits refused because another tab saved first):

```sql
select count(*) filter (where event = 'feed.post.edit.error' and context->>'error_code' = 'PT409') as conflicts,
       count(*) filter (where event = 'feed.post.edit.complete') as saves
from public.app_logs
where created_at > now() - interval '7 days';
```

---

## Sign-up writes and follow-up reads (feed post card)

Every sign-up write a member makes on a post card — opt in, withdraw, and the author's accept, decline, mark completed and unblock — writes exactly one wide-event row through `withMetric` (`recordSignUpWrite` in `apps/web/src/components/panels/feed-panel.tsx`). The row carries `duration_ms` and one `request_id`, which the write also sends to PostgREST as `x-request-id`. Its `outcome` is decided from the server's answer:

- `success`: the server changed the row (the RPC or the update answered with it);
- `no_change`: the request answered without an error and changed nothing — an accept, decline or mark completed whose update matched no row (`.select('id')` came back empty: the seeker had withdrawn), a `withdraw_opt_in` that answered `false` (the request was no longer pending), an `unblock_opt_in` that answered `false` (another tab got there first). The member is not told it was done: the acted post is read again, and the card's alert line then says "This request had already changed. It now shows where it stands." (or the plain "That didn't work" when that read failed);
- `failed`: the request failed. `error_code` is the server's code (SQLSTATE or PostgREST code) when it sent one, else the error's class; `error_message` is capped at 120 characters.

After an author action or a sent review the feed reads the acted post again on its own and then reads sign-up side data for that post (side data is kept per post; a page that is added merges its own posts' data). After a member's own opt in or withdraw it reads that member's status for that post. A follow-up read that fails writes one `feed.optin.reread_failed` row; the card stays, and the outcome of a confirmed action is still announced to the member.

| Event | Labels | Meaning |
|---|---|---|
| `feed.optin.write.complete` | `action` (`opt_in` · `withdraw` · `accept` · `decline` · `complete` · `unblock`), `outcome` (`success` · `no_change`), `request_id` | one sign-up write that answered without an error; `duration_ms` in its column |
| `feed.optin.write.error` | `action`, `outcome` (`failed`), `request_id`, plus `error_code` / `error_message` | one sign-up write that failed (a refusal such as "This offer is full" is a failure of the opt in) |
| `feed.optin.reread_failed` | `step` (`post` · `side_data` · `follow_up`), `action` (`accept` · `decline` · `complete` · `unblock` · `review`, or `optIn` / `withdraw` at step `follow_up`), `postId` (step `post` only) | `post`: the single-post re-read failed (the card is kept; a post that is gone is not an error and writes nothing). `side_data`: the sign-up rows could not be read again; each acted row is set from its own action's result and the member is told the list could not be refreshed. `follow_up`: anything else thrown while following up |

`feed.optin.update` and `feed.optin.unblock` (failure-only rows, no duration) are retired: `feed.optin.write.error` replaces them, so a failed write is one row, not two.

How often a write changes nothing, per action:

```sql
select context->>'action' as action,
       count(*) filter (where context->>'outcome' = 'success')   as success,
       count(*) filter (where context->>'outcome' = 'no_change') as no_change,
       count(*) filter (where context->>'outcome' = 'failed')    as failed,
       round(100.0 * count(*) filter (where context->>'outcome' = 'no_change') / nullif(count(*), 0), 1) as no_change_pct,
       percentile_cont(0.95) within group (order by duration_ms) as p95_ms
from public.app_logs
where event in ('feed.optin.write.complete', 'feed.optin.write.error')
  and created_at > now() - interval '7 days'
group by 1 order by 1;
```

Follow-up reads that failed:

```sql
select context->>'step' as step, context->>'action' as action, count(*)
from public.app_logs
where event = 'feed.optin.reread_failed' and created_at > now() - interval '7 days'
group by 1, 2 order by 3 desc;
```

---

## Share-preview images

`/api/og/{post,resource,business,organization}/[id]` answer with one of ten pre-rendered cards (`apps/web/src/lib/og-card.ts`; rule and design in [`share-previews.md`](share-previews.md)). The handler still runs for every request the CDN does not answer from its cache — it reads FEED's database for the item's kind and for the 404 — so each run writes exactly one row. The image is cached for a year once served, so a row means a first fetch of that URL (or one after a deployment purged the CDN).

| Event | Labels | Meaning |
|---|---|---|
| `og.image.complete` | `surface`, `kind`, `outcome` | one preview-image request. `surface`: `post` · `resource` · `business` · `organization` (which route). `kind`: the card served — `feed` · `resource_post` · `petition` · `seeker_request` · `source_offer` · `event_post` · `poll` · `resource` · `business` · `organization` — or `null` when nothing was served. `outcome`: `ok` (200) · `not_found` (404: hidden, deleted, not approved or unknown). Duration is in `duration_ms`. |
| `og.image.error` | `surface`, `kind`, `outcome` | the request failed and answered 500 (`Cache-Control: no-store`). `outcome` is `error`; `kind` is the card that was being served, or `null` when the failure came before the kind was known. `error_code` names the failure (a driver or system code, or the error's class); `error_message` is always the fixed text `preview image failed`, never the raw failure text, which could quote the request |

No item id and no text from the item is in either row. CDN cache status is not a label: the handler cannot see it, and a handler run is a CDN miss by definition.

Preview-image requests per day and kind:

```sql
select date_trunc('day', created_at)::date as day, context->>'kind' as kind, context->>'outcome' as outcome,
       count(*), round(avg(duration_ms)) as avg_ms
from public.app_logs
where event = 'og.image.complete' and created_at > now() - interval '14 days'
group by 1, 2, 3 order by 1 desc, 4 desc;
```

---

## Language: saves, profile reads and locale changes

A member's language lives in `profiles.preferred_language` (a guest's in localStorage). The in-memory profile in `AuthProvider` is what every surface reads its locale from (`useProfileLocale`). The `feed_locale` cookie (`apps/web/src/lib/locale-cookie.ts`) lets the server render the next page in that language. These three events show each step, so a language that does not apply, or comes back wrong, can be traced.

| Event | Labels | Meaning |
|---|---|---|
| `settings.language.save.complete` / `.error` | `from`, `to`, `scope`, `outcome` | one language save (`withMetric`, so `duration_ms` and `request_id` are columns). `scope`: `account` (the profile row) · `device` (a guest, localStorage). `outcome`: `ok` · `error` (the write answered an error; `error_code` is the SQLSTATE when there is one) · `aborted` (no answer within 12 s; `error_code` = `timeout`) · `no_row` (the update matched no row) · `no_profile` (no profile was in memory and it could not be read, so nothing was written: the screen could not have shown the new language). Every non-`ok` save takes the language back and shows a failure message; `Language saved` shows only when the screen switched. `from` is `none` when nothing was set. |
| `auth.profile.read` | `trigger`, `outcome`, `had_language`, `duration_ms` | one own-profile read (`get_my_profile`). `trigger`: `INITIAL_SESSION` · `SIGNED_IN` (also fired when a hidden tab becomes visible) · `USER_UPDATED` · `reconcile` · `refresh` · `update` · `language_save` (a save found no profile in memory and read it first). `outcome`: `ok` · `error` · `timeout` · `superseded` (another account's read started, so this one was dropped). A failed or timed-out read keeps the profile already loaded for the same user; a read that lands while a language save is in flight keeps the language on screen. |
| `i18n.locale_changed` | `from`, `to`, `source` | the locale the app shows, written once per change and once per page load. `source`: `cookie` (page load in the cookie's language) · `boot` (page load with no usable cookie, so English) · `save` (a save applied it, or took it back) · `profile_read` (a profile read brought a supported language) · `fallback` (no supported profile language: device choice, browser or English). `from` is `none` on page load. |

A save with no `i18n.locale_changed` row (`source = save`) after it means the language never reached the screen. A `profile_read` or `fallback` change that goes back to the old language after a save means a read brought a stale value.

Language saves and their outcomes over the last 14 days:

```sql
select date_trunc('day', created_at)::date as day, event, context->>'outcome' as outcome, context->>'scope' as scope,
       count(*), round(avg(duration_ms)) as avg_ms
from public.app_logs
where event like 'settings.language.save.%' and created_at > now() - interval '14 days'
group by 1, 2, 3, 4 order by 1 desc, 5 desc;
```

One member's language story (save, reads, changes), newest first:

```sql
select created_at, event, context
from public.app_logs
where user_id = '<uuid>' and (event like 'settings.language.save.%' or event in ('auth.profile.read', 'i18n.locale_changed'))
order by created_at desc limit 50;
```

---

## Petition signatures export (admin)

Moderation › Community › **Petition signatures**: a platform admin picks an approved petition and
downloads `petition-signatures-<petition id>-<YYYY-MM-DD>.csv` (POST `/api/admin/petitions/[id]/export`,
through `privilegedFetch`, so one `x-request-id` is shared by every row below).

| Row | Where | Labels / columns | When |
|---|---|---|---|
| `admin.petition.export` | `app_logs` (server) | `outcome` (`ok` · `denied` · `error`), `row_count`, `duration_ms`, `request_id`, `code` (`auth` · `insufficient_tier` · `invalid_id` · `not_found` · `read_failed` · `incomplete` · `audit_failed` · `gate_failed`, `null` on ok) | exactly once per attempt |
| `petition.export` | `admin_actions` (via `record_admin_action`) | `actor_id`, `actor_tier`, `target_type='petition'`, `target_id`, `outcome` (`ok` · `error`), `reason` (the code), `details.row_count`, `request_id` | exactly once per attempt by a platform admin; a caller who is not one is refused before anything is read or written |
| `admin.petition.export.complete` / `.error` | `app_logs` (browser) | `request_id` | the client's `privilegedFetch` latency row |

Only approved petitions can be exported (an admin's own draft is `not_found`). The file is sent only after its `ok` audit row is written. No row carries a name, IP address or
device: the `request_id` joins the event to the audit row, which records the petition. The CSV holds
Full Name, Signed At, Affirmation and Petition Version Hash only (`lib/petition-csv.ts`); IP address
and user agent are read by `export_petition_signatures` on the server and dropped there. Reads are
paged 1,000 at a time (prod PostgREST `max_rows` = 1000) and checked against
`get_petition_signature_count`; fewer rows than the count fails as `incomplete` with no file.
The first export of a petition sets `petitions.exported_at`, which locks withdrawals (migration
`20260613000000`).

## Moderation and Community failures (admin)

The admin console's failure lines are in the admin's language (P6 W3, `lib/i18n-admin-moderation.ts`); the
diagnostic stays in `app_logs`, one row per failure, by code only — a PostgREST message can quote the
values it was given, so no message text is logged.

| Event | Labels | When |
|---|---|---|
| `admin.reports.load_failed` | `code` (the PostgREST code, else the error's class) | warn: the Moderation › Reports queue could not read the open reports or their posts (`app/(admin)/moderation/reports-queue.tsx`); nothing else records that read |
| `admin.community.insights_failed` | `code` (the PostgREST code of the posts read · `http` · the error's class), `status` (the HTTP status, with `http` only) | warn: Community › Insights could not be generated (`community-summary-section.tsx`); `/api/community-summary` writes no row of its own |

A refused or failed post moderation action already writes `admin.post.<action>.error` (withMetric, via
`privilegedRpc`) and `admin.denied`; it gets no further row. Only if the call threw before
`privilegedRpc` returned would `moderatePost` write `admin.denied` with `code` = the error's class.

## Resources, Manage, Businesses and organization admin failures (admin)

P6 W4 puts the Resources, Manage and Businesses tabs, the resource edit dialog, the organization admin
page, its roster and the check-in kiosk in the admin's language (`lib/i18n-admin-resources.ts`,
`lib/i18n-org-admin.ts`). A failure shows a translated line, never the server's text. Where nothing
recorded the failure before, one row is written with its code only (`lib/failure-code.ts`: the
PostgREST code or SQLSTATE, else the error's class):

| Event | Labels | When |
|---|---|---|
| `admin.resources.load_failed` | `code` | warn: the Resources review queue could not be read (`admin_list_pending_resources`, `resources-tab.tsx`) |
| `admin.resource.discover_failed` | `code` (`http` · `no_session` · the error's class), `status` (the HTTP status, with `http` only) | warn: Discover failed (`resource-discover` edge function); its reply text is neither shown nor logged. A timeout is not a failure (it reloads the queue) |
| `admin.resource.list_failed` | `code`, `page` (`first` · `more`) | warn: the Manage list (`admin_list_resources`) could not be read |
| `admin.org.members_failed` | `code` (SQLSTATE · `no_rows` for a write that matched nothing), `op` (`load` · `add` · `remove` · `role`) | warn: a roster read or write failed (`orgs-section.tsx` `OrgMembers`, `org-members-data.ts`) |
| `admin.checkin.kiosk.failed` | `code`, `op` (`load` · `confirm` · `walkin`) | warn: the check-in kiosk's attendance read or an `organizer_confirm` call failed (`organizer-checkin-display.tsx`); the 10-second refresh writes one row per run of failures |

Paths that already wrote a row get none added: approve / reject / update of a resource or a business
(`admin.resource.*`, `admin.business.*` via `privilegedRpc` / `withMetric` / `logger.error`), a resource
save (`admin.resource.save`), and the business reads (`business.pending.fetch`, `business.admin.list.fetch`).

## Sign-in, sign-up and password failures (P6 W6)

Sign in, sign up, forgot / reset password and the two-factor prompt are in the visitor's language
(`lib/i18n-auth.ts`). A failure shows a translated line chosen from the error's code (Supabase
`AuthError.code`, else the error's class — `lib/failure-code.ts`); Supabase's own text is neither
shown nor stored. Where nothing recorded the failure before, one row is written with the code only:

| Event | Labels | When |
|---|---|---|
| `auth.signup.failed` | `code`, `step` (`signup` · `resend`) | warn: `auth.signUp` or `auth.resend` failed, or sign-up answered with an existing account (`code` = `user_already_exists`) (`app/(auth)/signup/page.tsx`) |
| `auth.guest.failed` | `code`, `step` (`login` · `signup`: the page the guest button was on) | warn: `auth.signInAnonymously` failed |
| `auth.password.failed` | `code`, `step` (`forgot` · `reset`) | warn: `auth.resetPasswordForEmail` or `auth.updateUser({ password })` failed (an abort or the 8-second timeout counts as success, as before) |

Paths that already wrote a row get none added: a refused password sign-in is recorded server-side by
`/api/auth/check-lockout` (`record_attempt`); an OAuth start failure writes `oauth.start.error`, which
now carries `provider` and `error_code` only (no `error_message`); the OAuth callback writes its
`oauth.callback.*` rows. A form's own checks (passwords differ, terms not accepted, CSRF) are not
failures of a call and write nothing. The `AUTH_LOGIN_SUCCESS` audit row carries `method` only (no
email address: the audit log is admin-readable).

## Naming convention

Operations use dot-namespacing (`namespace.verb`), lowercase. Duration is always `duration_ms` (integer).

---

## How to add a new metric or event

1. Identify the single dominant async call for the hot path (network fetch, DB query, storage op).
2. Import `withMetric` (timed operation) or `logEvent` (named product event) from `@/lib/logger`.
3. Wrap with `async () => await <existing call>` if the call returns a PromiseLike (Supabase builders).
4. Choose flat-primitive attrs: no PII, use counts/lengths/category labels/ids.
5. Add the event name(s) and label keys to `EVENT_REGISTRY` in `src/lib/event-registry.ts` (`<op>.complete` and `<op>.error` for `withMetric`).
6. Run `npx vitest run src/lib/__tests__/event-registry.test.ts` and `npm run type-check`.

```typescript
// Timed operation (Supabase builder):
const { data, error } = await withMetric(
  'namespace.verb',
  { category: selectedCategory ?? null, limit: PAGE_SIZE },
  async () => await supabase.from('table').select('*').eq('col', value)
)

// Named product event:
logEvent('admin.resource.autocomplete', { query_len: 9, result_count: 5, outcome: 'suggest' })
```

---

## PII policy

Persisted labels must never contain:
- Names, email addresses, phone numbers, SSNs, addresses, coordinates or viewport bounds
- Free-text content (message body, form field values, search text)
- User ids (use the server-derived `user_id` column), IP addresses or device fingerprints
- The id of the person an admin acted on: `admin.user.*`, `admin.tier.set*`, `admin.notes.*`, `admin.denied` and `admin.audit.*` carry no `target_id` — their `request_id` joins to the durable `admin_actions` row, which records the target

Use instead: `content_length` (character count), `file_size` (bytes), `category` (enum label), `template_id` (opaque ID), `has_signature` (boolean).

`error_message` is capped at 120 characters and kept only on error-level rows. A Postgres constraint message can echo a column value; for writes that touch personal fields, log a scrubbed error (code + static message) as `runResourceSave` does.

---

## Known follow-ups

- Edge functions' `getCorrelationId` (`supabase/functions/_shared/log.ts`) returns the inbound `x-request-id` header unvalidated. It only reaches the edge function's console output today (not `app_logs`); validate it with the same shape as `safeRequestId` during security hardening.
- The SQL `public.request_id()` accepts `^[A-Za-z0-9_-]{1,64}$` (it allows `_`), while the TypeScript `safeRequestId` accepts `^[A-Za-z0-9-]{1,64}$`. An id containing `_` is kept in `admin_actions.request_id` but dropped from `app_logs.request_id`, so the two would not join. Align them during security hardening.
- `public.log_engagement_failure` (migration `20261005000000_p2_1a_engagement.sql`, lines 239-249) writes its `p_detail` argument (its callers pass the raw Postgres `SQLERRM`) into `app_logs` directly from SQL, bypassing `EVENT_REGISTRY` and the 120-character `error_message` cap. It predates the first-party logging foundation and is scheduled for the security-hardening objective.

## Weekly review

Run with the service role (Management API SQL endpoint). All three read first-party data only.

**1. p95 latency by operation, this week vs last week** (`app_logs`, 30-day retention):
```sql
-- operations whose p95 grew ≥ 25% week-over-week (≥ 5 samples in each week)
select * from public.app_logs_latency_regressions(1.25, interval '7 days', interval '7 days', 5);

-- full table, every operation
with w as (
  select event,
         case when created_at >= now() - interval '7 days' then 'this' else 'last' end as wk,
         duration_ms
  from public.app_logs
  where duration_ms is not null and created_at >= now() - interval '14 days'
)
select event,
       percentile_cont(0.95) within group (order by duration_ms) filter (where wk = 'this') as p95_this_week,
       percentile_cont(0.95) within group (order by duration_ms) filter (where wk = 'last') as p95_last_week,
       count(*) filter (where wk = 'this') as n_this,
       count(*) filter (where wk = 'last') as n_last
from w group by event order by p95_this_week desc nulls last;
```

**2. Error rate by operation and error_code** (last 7 days):
```sql
with ops as (
  select regexp_replace(event, '\.(complete|error)$', '') as operation,
         event like '%.error' as failed,
         context->>'error_code' as error_code
  from public.app_logs
  where created_at >= now() - interval '7 days'
    and (event like '%.complete' or event like '%.error')
)
select operation,
       count(*) as calls,
       count(*) filter (where failed) as errors,
       round(100.0 * count(*) filter (where failed) / count(*), 2) as error_pct
from ops group by operation having count(*) filter (where failed) > 0
order by error_pct desc;

select regexp_replace(event, '\.error$', '') as operation, context->>'error_code' as error_code, count(*)
from public.app_logs
where level = 'error' and created_at >= now() - interval '7 days'
group by 1, 2 order by 3 desc;
```

**3. RPC database-time deltas between weekly snapshots** (`app_query_stats_weekly`, 26-week retention, captured Mondays 04:23 UTC by pg_cron `app_query_stats_weekly`):
```sql
with s as (
  select query_label, captured_at, calls, total_exec_time_ms, rows,
         lag(calls)              over w as prev_calls,
         lag(total_exec_time_ms) over w as prev_ms,
         lag(rows)               over w as prev_rows
  from public.app_query_stats_weekly
  window w as (partition by query_label order by captured_at)
), d as (
  -- after a stats reset the counters drop, so the current value is the delta
  select query_label, captured_at,
         case when calls >= prev_calls then calls - prev_calls else calls end as calls_delta,
         case when total_exec_time_ms >= prev_ms then total_exec_time_ms - prev_ms else total_exec_time_ms end as db_ms_delta,
         case when rows >= prev_rows then rows - prev_rows else rows end as rows_delta
  from s where prev_calls is not null
)
select query_label, captured_at, calls_delta, round(db_ms_delta::numeric, 1) as db_ms_delta,
       round((db_ms_delta / nullif(calls_delta, 0))::numeric, 2) as mean_ms, rows_delta
from d
where captured_at = (select max(captured_at) from public.app_query_stats_weekly)
order by db_ms_delta desc;
```
