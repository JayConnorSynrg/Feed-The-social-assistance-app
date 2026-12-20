'use client'

// events-panel.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The members' Events tab. It lists exactly the events the community feed shows — the
// upcoming_events RPC applies the same server rule as ranked_feed_v2 (each date appears from
// the organizer's "post N days before" day, venue time, until it ends) — one card per event
// (its next shown date), grouped Today / This week / Later by the venue's calendar day. Each
// card is the shared EventCard, so repeating events read "Every week on Saturday · Next: …" and a
// cancelled date that comes first reads "Sat, Oct 10 cancelled — next: Sat, Oct 24".
//
// Deep link: #events?focus=event:<id> (an admin's "View in feed", lib/member-url.ts) reaches this
// panel as panelParams.focus. Once per link the list is read fresh, the event's card is scrolled
// into view, focused and ringed in lime (4 s or until it loses focus), one nav.deeplink.resolve row
// records found / not_found, and the focus is cleared. An event not in the list gets a polite
// status line and nothing else moves.
//
// An organization / platform admin manages an event from its card's ⋯ menu (edit, add dates, cancel
// this date, Edit in admin). After a save only that card is re-read (lib/event-card-data.ts
// reloadEventCard) and put back in date order — the list stays on screen and the change is
// announced; a card that is no longer listed leaves, and focus moves to the tab heading if it was in it.

import { useState, useEffect, useCallback, useDeferredValue, useRef, type ReactNode, type Ref } from 'react'
import dynamic from 'next/dynamic'
import { Calendar, Loader2, AlertCircle, Search } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/hooks/use-auth'
import { useProfileLocale } from '@/hooks/use-profile-locale'
import { prefersReducedMotion } from '@/lib/accessibility-prefs'
import { logEvent, withMetric } from '@/lib/logger'
import type { FocusTarget } from '@/lib/deep-link'
import { usePanelContext } from '@/components/layout/feed-shell'
import { dir, type Locale } from '@/lib/i18n'
import { eventFormT } from '@/lib/i18n-event-forms'
import { eventMemberT } from '@/lib/i18n-event-member'
import { applyCheckinResult, checkinResultEffect, mergeCheckinState, type CheckinState } from '@/lib/event-checkin-state'
import { loadEventCards } from '@/lib/event-card-data'
import { useEventCardRefresh } from '@/hooks/use-event-card-refresh'
import { EventCard, type TileExpandSource } from '@/components/feed/event-card'
import { SectionTabs, tabId, tabPanelProps } from '@/components/community/section-tabs'
import { SectionSearch } from '@/components/community/section-search'
import { ALL_CATEGORIES, CategoryChips, chipOptions } from '@/components/community/category-chips'
import { communityT } from '@/lib/i18n-community-sections'
import { formatMessage } from '@/lib/format-message'
import { EVENT_TYPES, eventTypeLabel } from '@/lib/i18n-event-forms'
import { browserTimeZone, formatCalendarDate, isKnownTimeZone, venueDateKey } from '@/lib/event-time'
import { buildCalendarDays, CALENDAR_ROW_LIMIT, daysBetween, loadCalendarOccurrences, stripDays, type CalendarDay } from '@/lib/event-calendar'
import { emptyCheckinState, loadCheckinState } from '@/lib/event-checkin-state'
import { dayOffsetBucket, sectionSearchAttrs } from '@/lib/community-section-log'
import { logger } from '@/lib/logger'
import { EventAdminViewContext, type EventAdminViewRequest, type EventCardChange } from '@/components/events/event-card-admin-menu'

// The in-panel admin views (Edit event / Add dates / Cancel date), loaded the first time an admin opens one.
const LazyEventAdminPanelView = dynamic(() => import('@/components/events/event-admin-panel-view').then((m) => m.EventAdminPanelView), { ssr: false })
import {
  groupEventsByVenueDay,
  orderByShownDate,
  replaceEventCard,
  upcomingEventRefs,
  type EventCardItem,
  type EventDayGroup,
  type UpcomingEventRow,
} from '@/components/feed/post-model'

const UPCOMING_LIMIT = 50
const QUERY_TIMEOUT_MS = 12_000

export type EventsTabState =
  | { status: 'loading' }
  | { status: 'error' }
  /** loadedAt: the clock the day groups are computed with (the time the list was loaded). */
  | { status: 'ready'; items: EventCardItem[]; checkin: CheckinState; loadedAt: number }

const GROUPS: ReadonlyArray<{ key: EventDayGroup; label: 'groupToday' | 'groupThisWeek' | 'groupLater' }> = [
  { key: 'today', label: 'groupToday' },
  { key: 'week', label: 'groupThisWeek' },
  { key: 'later', label: 'groupLater' },
]

export interface EventsTabViewProps {
  state: EventsTabState
  locale: Locale
  onRetry: () => void
  /** A check-in finished on a card: the date's id and the check_in answer (null = unknown). */
  onCheckedIn: (occurrenceId: string, result: string | null) => void
  /** The tab heading (focused after a reload settles). */
  titleRef?: Ref<HTMLHeadingElement>
  /** False on the first paint: the status region mounts empty, so the first message that
   *  enters it ("Loading events…") is announced. */
  announce?: boolean
  /** The clock the cards read (tests); defaults to their mount time. */
  now?: number
  /** The viewer's zone (tests); defaults to the browser's. */
  viewerTz?: string
  /** A deep link named an event this list does not show (polite status line). */
  focusMiss?: boolean
  /** The event a deep link brought into view (its card is ringed). */
  highlightId?: string | null
  /** The list section (the deep-link focus looks for the card inside it). */
  listRef?: Ref<HTMLElement>
  /** An admin changed an event from its card's ⋯ menu (the panel re-reads that card). */
  onManaged?: (eventId: string, change: EventCardChange) => void
  /** What the last change from a card menu did (announced politely). */
  notice?: string
  /** Variant D: the selected tab, the search (typed / deferred for filtering / settled for the
   *  count), the category chip, whether the chips are shown, the open tile, the Calendar. */
  tab?: EventsTab
  onTabChange?: (tab: EventsTab) => void
  query?: string
  filterQuery?: string
  settledQuery?: string
  onQueryChange?: (query: string) => void
  category?: string
  onCategoryChange?: (category: string) => void
  chipsOpen?: boolean
  onSearchFocus?: () => void
  expandedKey?: string | null
  onExpandedChange?: (key: string | null, source: TileExpandSource) => void
  calendar?: CalendarState
  chosenDay?: string | null
  onChooseDay?: (day: string) => void
  onCalendarRetry?: () => void
  /** An in-panel admin view is open: it replaces the tabs and the list (kept mounted, hidden)
   *  under the section heading. */
  adminView?: ReactNode
  /** Given to the tiles' ⋯ menus: show an admin view in the section (absent = dialogs). */
  onOpenAdminView?: (request: EventAdminViewRequest) => void
}

export type EventFocusDecision = { outcome: 'found'; eventId: string } | { outcome: 'not_found' }

/** Where a deep-link focus lands in a settled list: the event's card, or nowhere (not listed, or
 *  the list could not be read). */
export function decideEventFocus(target: FocusTarget, state: Exclude<EventsTabState, { status: 'loading' }>): EventFocusDecision {
  if (state.status === 'ready' && state.items.some((item) => item.eventId === target.id)) {
    return { outcome: 'found', eventId: target.id }
  }
  return { outcome: 'not_found' }
}

/** A focus waiting for the list: `staleState` is the list that was on screen when it arrived
 *  (null when a read was already running), which may predate the event. */
export interface PendingFocus {
  target: FocusTarget
  staleState: EventsTabState | null
}

/** Resolve the pending focus against this state? Only once a read that started after it arrived
 *  has settled — never against the loading state or the list it arrived on. */
export function focusSettles(pending: PendingFocus | null, state: EventsTabState): state is Exclude<EventsTabState, { status: 'loading' }> {
  return pending !== null && state.status !== 'loading' && state !== pending.staleState
}

/** A focus link arrives. A list already on screen may predate the event (the admin just created
 *  it), so it is read again (`reread`) and the focus waits for that read; while a read is running
 *  the focus waits for it. */
export function arriveFocus(target: FocusTarget, current: EventsTabState): { pending: PendingFocus; reread: boolean } {
  const settled = current.status !== 'loading'
  return { pending: { target, staleState: settled ? current : null }, reread: settled }
}

/** The focus was never resolved (the member left the Events tab before the list loaded): true once,
 *  so the unmount writes exactly one `abandoned` row. */
export function abandonFocus(pending: { current: PendingFocus | null }): boolean {
  if (!pending.current) return false
  pending.current = null
  return true
}

/** The live highlight: its expiry timer and its blur listener. */
export interface HighlightHandle {
  timer: ReturnType<typeof setTimeout>
  detach: () => void
}

/** End the current highlight's timer and blur listener (a new focus arrived, or the panel left),
 *  so an earlier highlight can never clear a later one early. */
export function endHighlight(handle: HighlightHandle | null, clearTimer: (t: ReturnType<typeof setTimeout>) => void): null {
  if (handle) {
    clearTimer(handle.timer)
    handle.detach()
  }
  return null
}

/** Take the pending focus if this state settles it: returns its target and decision exactly once
 *  (the ref is emptied), null otherwise. */
/**
 * A new focus replaces one still waiting for the list: the earlier one is abandoned (true → its one
 * `abandoned` row), so a double-clicked link writes a row per arrival, never fewer.
 */
export function supersedeFocus(pending: { current: PendingFocus | null }, next: PendingFocus | null): boolean {
  const abandoned = abandonFocus(pending)
  pending.current = next
  return abandoned
}

export function takeSettledFocus(
  pending: { current: PendingFocus | null },
  state: EventsTabState,
): { target: FocusTarget; decision: EventFocusDecision } | null {
  const p = pending.current
  if (!focusSettles(p, state) || !p) return null
  pending.current = null
  return { target: p.target, decision: decideEventFocus(p.target, state) }
}

/** The Events section's two tabs (variant D). */
export type EventsTab = 'search' | 'calendar'

export type CalendarState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; days: CalendarDay[]; checkin: CheckinState; today: string }

/** The member's search and filter on the loaded list (client-side; the 50-row cap stays). */
export function filterEvents(items: readonly EventCardItem[], query: string, category: string): EventCardItem[] {
  const q = normalize(query.trim())
  return items.filter((item) => {
    if (category !== ALL_CATEGORIES && item.eventType !== category) return false
    if (!q) return true
    return [item.title, item.orgName, item.locationName, item.city, item.notes].some((f) => f && normalize(f).includes(q))
  })
}

function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()
}

/** The tile key: one open at a time across both tabs. */
export const tileKey = (tab: EventsTab, item: EventCardItem) => (tab === 'search' ? `search:${item.eventId}` : `calendar:${item.occurrenceId}`)

export const EVENTS_TABS_ID = 'events'

/** The Events section's rendering for one load state (pure; EventsPanel owns the loading). */
export function EventsTabView({
  state,
  locale,
  onRetry,
  onCheckedIn,
  titleRef,
  announce = true,
  now,
  viewerTz,
  focusMiss = false,
  highlightId = null,
  listRef,
  onManaged,
  notice = '',
  tab = 'search',
  onTabChange = () => {},
  query = '',
  filterQuery = query,
  settledQuery = query,
  onQueryChange = () => {},
  category = ALL_CATEGORIES,
  onCategoryChange = () => {},
  chipsOpen = false,
  onSearchFocus = () => {},
  expandedKey = null,
  onExpandedChange = () => {},
  calendar = { status: 'idle' },
  chosenDay = null,
  onChooseDay = () => {},
  onCalendarRetry = () => {},
  adminView = null,
  onOpenAdminView,
}: EventsTabViewProps) {
  const showMiss = focusMiss && state.status === 'ready'
  // Two status regions, always mounted: the list's (every load / reload outcome, a deep-link miss,
  // empty) and, separately, what the last change from a card's ⋯ menu did — so a save that removes
  // the last card still lets "No upcoming events yet." be announced; a load's status text never
  // replaces the notice; a new load (Retry) clears it. Both stay empty on the first paint
  // (`announce`), so their first text is announced.
  const announcement = !announce
    ? ''
    : state.status === 'loading'
      ? eventFormT(locale, 'loading')
      : state.status === 'error'
        ? eventFormT(locale, 'loadError')
        : showMiss
          ? eventMemberT(locale, 'focusNotListed')
          : state.items.length === 0
            ? eventFormT(locale, 'eventsTabEmpty')
            : ''
  const items = state.status === 'ready' ? state.items : []
  const filtering = filterQuery.trim() !== '' || category !== ALL_CATEGORIES
  const shown = filtering ? filterEvents(items, filterQuery, category) : items
  // The count names the settled search (after typing pauses), so it is not re-announced per key.
  const settledCount = filterEvents(items, settledQuery, category).length
  const countText =
    state.status === 'ready' && (settledQuery.trim() !== '' || category !== ALL_CATEGORIES)
      ? formatMessage(communityT(locale, 'resultCount'), { n: settledCount, total: items.length })
      : ''
  const chips = chipOptions(EVENT_TYPES, items.map((i) => i.eventType)).map((v) => ({ value: v, label: eventTypeLabel(v, locale) }))
  const checkinOf = (id: string) =>
    state.status !== 'ready'
      ? { myStatus: 'none' as const, anon: false }
      : {
          myStatus: state.checkin.statuses[id] ?? (calendar.status === 'ready' ? calendar.checkin.statuses[id] : undefined) ?? 'none',
          anon: state.checkin.anonClaims.has(id) || (calendar.status === 'ready' && calendar.checkin.anonClaims.has(id)),
        }
  const card = (item: EventCardItem, t: EventsTab) => {
    const key = tileKey(t, item)
    const c = checkinOf(item.occurrenceId)
    return (
      <EventCard
        key={key}
        event={item}
        locale={locale}
        surface="events-tab"
        headingLevel={4}
        myStatus={c.myStatus}
        anonymousClaimed={c.anon}
        onCheckedIn={onCheckedIn}
        now={now}
        viewerTz={viewerTz}
        highlighted={t === 'search' && item.eventId === highlightId}
        onManaged={onManaged}
        expanded={expandedKey === key}
        onExpandedChange={(next, source) => onExpandedChange(next ? key : null, source)}
      />
    )
  }

  return (
    <EventAdminViewContext.Provider value={onOpenAdminView ?? null}>
    <section ref={listRef} lang={locale} dir={dir(locale)} aria-labelledby="events-tab-title" className="flex flex-col">
      {/* The heading sits above the tablist, so both tabs (Search and Calendar) are under it. */}
      <div className="flex items-center gap-2 pb-3">
        <Calendar className="w-5 h-5 text-lime-700 flex-shrink-0" aria-hidden="true" />
        <h2 id="events-tab-title" ref={titleRef} tabIndex={-1} className="text-lg font-bold text-stone-900 rounded focus:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2">
          {eventMemberT(locale, 'eventsTabTitle')}
        </h2>
      </div>
      {adminView}
      {/* While a view is open the agenda stays mounted (tiles keep their state) but hidden. */}
      <div hidden={adminView !== null} className={adminView === null ? 'contents' : undefined} data-testid="events-agenda">
      <SectionTabs
        tabs={[
          { id: 'search', label: communityT(locale, 'tabSearch'), icon: <Search className="h-4 w-4" aria-hidden="true" /> },
          { id: 'calendar', label: communityT(locale, 'tabCalendar'), icon: <Calendar className="h-4 w-4" aria-hidden="true" /> },
        ]}
        selected={tab}
        onSelect={onTabChange}
        locale={locale}
        idPrefix={EVENTS_TABS_ID}
        label={communityT(locale, 'viewsLabel')}
      />

      <p role="status" aria-live="polite" className="sr-only" data-testid="events-tab-status">
        {announcement}
      </p>
      <p role="status" aria-live="polite" className="sr-only" data-testid="events-tab-notice">
        {announce ? notice : ''}
      </p>
      <p role="status" aria-live="polite" className="sr-only" data-testid="events-result-count">
        {announce ? countText : ''}
      </p>

      <div {...tabPanelProps(EVENTS_TABS_ID, 'search', tab === 'search')} data-events-panel="search" className="flex flex-col gap-4 pt-3">
        <SectionSearch
          inputId="events-search"
          label={communityT(locale, 'searchLabel')}
          placeholder={communityT(locale, 'searchPlaceholder')}
          value={query}
          onChange={onQueryChange}
          onFocus={onSearchFocus}
        >
          {chipsOpen && chips.length > 0 && (
            <CategoryChips
              label={communityT(locale, 'category')}
              allLabel={communityT(locale, 'all')}
              options={chips}
              value={category}
              onChange={onCategoryChange}
              locale={locale}
            />
          )}
        </SectionSearch>

        {countText && (
          <p aria-hidden="true" className="text-sm text-stone-700" data-testid="events-count-visible">
            {countText}
          </p>
        )}

        {showMiss && (
          <p aria-hidden="true" data-testid="events-focus-miss" className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700">
            {eventMemberT(locale, 'focusNotListed')}
          </p>
        )}

        {state.status === 'loading' && (
          <div aria-hidden="true" className="flex flex-col items-center justify-center h-48 gap-3">
            <Loader2 className="w-7 h-7 text-lime-700 animate-spin" aria-hidden="true" />
            <p className="text-sm text-stone-600">{eventFormT(locale, 'loading')}</p>
          </div>
        )}

        {state.status === 'error' && (
          <div className="flex flex-col items-center justify-center h-48 gap-3 p-6 text-center">
            <AlertCircle className="w-7 h-7 text-red-700" aria-hidden="true" />
            <p aria-hidden="true" className="text-sm text-stone-700">{eventFormT(locale, 'loadError')}</p>
            <button
              type="button"
              data-control="retry"
              onClick={onRetry}
              className="min-h-11 min-w-6 px-4 rounded-lg text-sm font-semibold text-lime-800 underline underline-offset-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2"
            >
              {eventFormT(locale, 'retry')}
            </button>
          </div>
        )}

        {state.status === 'ready' && state.items.length === 0 && (
          <div className="flex flex-col items-center justify-center h-48 gap-3 p-6 text-center">
            <Calendar className="w-8 h-8 text-stone-500" aria-hidden="true" />
            <p aria-hidden="true" className="text-sm text-stone-600 font-medium">{eventFormT(locale, 'eventsTabEmpty')}</p>
          </div>
        )}

        {state.status === 'ready' && state.items.length > 0 && shown.length === 0 && (
          <p className="py-6 text-center text-sm text-stone-700" data-testid="events-no-match">
            {communityT(locale, 'noMatch')}
          </p>
        )}

        {state.status === 'ready' && shown.length > 0 && (() => {
          const grouped = groupEventsByVenueDay(shown, now ?? state.loadedAt)
          return GROUPS.filter((g) => grouped[g.key].length > 0).map((g) => (
            <section key={g.key} aria-labelledby={`events-group-${g.key}`} className="flex flex-col gap-3">
              <h3 id={`events-group-${g.key}`} className="text-sm font-semibold text-stone-600 uppercase tracking-wide">
                {eventFormT(locale, g.label)}
              </h3>
              <div className="grid gap-3 md:grid-cols-2">{grouped[g.key].map((item) => card(item, 'search'))}</div>
            </section>
          ))
        })()}
      </div>

      <div {...tabPanelProps(EVENTS_TABS_ID, 'calendar', tab === 'calendar')} data-events-panel="calendar" className="flex flex-col gap-4 pt-3">
        <EventsCalendar
          calendar={calendar}
          locale={locale}
          chosenDay={chosenDay}
          onChooseDay={onChooseDay}
          onRetry={onCalendarRetry}
          renderCard={(item) => card(item, 'calendar')}
        />
      </div>
      </div>
    </section>
    </EventAdminViewContext.Provider>
  )
}

/** The Calendar tab: the day strip and the day-by-day agenda of the same tiles. */
function EventsCalendar({
  calendar,
  locale,
  chosenDay,
  onChooseDay,
  onRetry,
  renderCard,
}: {
  calendar: CalendarState
  locale: Locale
  chosenDay: string | null
  onChooseDay: (day: string) => void
  onRetry: () => void
  renderCard: (item: EventCardItem) => React.ReactNode
}) {
  if (calendar.status === 'idle' || calendar.status === 'loading') {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-3" data-testid="events-calendar-loading">
        <Loader2 className="h-7 w-7 animate-spin text-lime-700" aria-hidden="true" />
        <p className="text-sm text-stone-600">{communityT(locale, 'calendarLoading')}</p>
      </div>
    )
  }
  if (calendar.status === 'error') {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-3 text-center">
        <p role="alert" className="text-sm text-stone-700">{communityT(locale, 'calendarError')}</p>
        <button type="button" data-control="retry" onClick={onRetry} className="min-h-11 px-4 rounded-lg text-sm font-semibold text-lime-800 underline underline-offset-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700">
          {eventFormT(locale, 'retry')}
        </button>
      </div>
    )
  }
  const withDates = new Set(calendar.days.map((d) => d.day))
  return (
    <>
      <ul aria-label={communityT(locale, 'chooseDay')} className="flex gap-1 overflow-x-auto pb-1" data-testid="events-day-strip">
        {stripDays(calendar.today, calendar.days).map((day) => (
          <li key={day} className="shrink-0">
            <button
              type="button"
              data-control="day"
              data-day={day}
              aria-pressed={chosenDay === day}
              aria-current={day === calendar.today ? 'date' : undefined}
              onClick={() => onChooseDay(day)}
              className={`flex h-14 w-12 flex-col items-center justify-center rounded-xl text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 ${
                chosenDay === day
                  ? 'bg-[#4a5d23] text-white forced-colors:border-2 forced-colors:underline forced-colors:decoration-2'
                  : 'text-stone-800 hover:bg-stone-100'
              }`}
            >
              <span className="text-xs">{formatCalendarDate(day, locale, { weekday: 'short' })}</span>
              <span className="font-bold">{formatCalendarDate(day, locale, { day: 'numeric' })}</span>
              <span className="sr-only">{formatCalendarDate(day, locale, { month: 'short' })}</span>
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${withDates.has(day) ? (chosenDay === day ? 'bg-white' : 'bg-[#4a5d23]') : 'bg-transparent'}`} />
            </button>
          </li>
        ))}
      </ul>
      {calendar.days.length === 0 ? (
        <p className="py-6 text-center text-sm text-stone-700">{communityT(locale, 'calendarEmpty')}</p>
      ) : (
        calendar.days.map((d) => (
          <section key={d.day} aria-labelledby={`events-day-${d.day}`} className="flex flex-col gap-3">
            <h3 id={`events-day-${d.day}`} tabIndex={-1} className="scroll-mt-24 rounded text-sm font-semibold uppercase tracking-wide text-stone-600 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700">
              {formatCalendarDate(d.day, locale, { weekday: 'short', day: 'numeric', month: 'short' })}
            </h3>
            <div className="grid gap-3 md:grid-cols-2">{d.items.map(renderCard)}</div>
          </section>
        ))
      )}
    </>
  )
}

/** The Events tab's card-change handler: its own re-read, then the feed's copy of the same event
 *  (`onEventChanged`, when the feed holds one). */
export function withFeedSync(
  onManaged: (eventId: string, change: EventCardChange) => void,
  onEventChanged?: (eventId: string, change: EventCardChange) => void,
): (eventId: string, change: EventCardChange) => void {
  return (eventId, change) => {
    onManaged(eventId, change)
    onEventChanged?.(eventId, change)
  }
}

export function EventsPanel({ onEventChanged }: {
  /** The community feed's quiet re-read of its copy of an event changed here. */
  onEventChanged?: (eventId: string, change: EventCardChange) => void
} = {}) {
  const supabase = createClient()
  const { loading: authLoading, user, isAnonymous } = useAuth()
  const locale = useProfileLocale()
  const [state, setState] = useState<EventsTabState>({ status: 'loading' })
  const userId = user?.id ?? null
  const { panelParams, setPanelParams } = usePanelContext()
  const focus = panelParams.focus

  // The initial state is 'loading'; Retry and a check-in set it again before calling load().
  const load = useCallback(async () => {
    try {
      const loadedAt = Date.now()
      // One wide event per load (events.tab.load.complete / .error) covering the RPC and the
      // card loader (shared with the feed); the member sees the translated message, never the
      // database text.
      // at_cap: the list hit its row limit — the client-side search then cannot see every event,
      // which is the signal that a server-side search is needed.
      const attrs = { limit: UPCOMING_LIMIT, at_cap: false }
      const { items, checkin } = await withMetric('events.tab.load', attrs, async () => {
        const { data, error } = await supabase
          .rpc('upcoming_events', { p_limit: UPCOMING_LIMIT })
          .abortSignal(AbortSignal.timeout(QUERY_TIMEOUT_MS))
        if (error) throw error
        attrs.at_cap = (data?.length ?? 0) >= UPCOMING_LIMIT
        return loadEventCards(supabase, upcomingEventRefs((data ?? []) as UpcomingEventRow[]), {
          surface: 'events_tab',
          userId,
          isGuest: isAnonymous,
          timeoutMs: QUERY_TIMEOUT_MS,
        })
      })
      setState({ status: 'ready', items, checkin, loadedAt })
    } catch {
      setState({ status: 'error' })
    }
  }, [supabase, userId, isAnonymous])

  useEffect(() => {
    // load() sets state only after its awaited reads (the initial state is already 'loading').
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!authLoading) void load()
  }, [authLoading, load])

  // A reload replaces the control the member used (Retry, or a card), so once it settles focus
  // goes to the tab heading.
  const titleRef = useRef<HTMLHeadingElement>(null)
  // The always-mounted status region (it carries "Loading events…") starts empty and gets its
  // first text a frame later, so that first message is announced.
  const [announce, setAnnounce] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setAnnounce(true))
    return () => cancelAnimationFrame(id)
  }, [])
  const focusTitleAfterLoad = useRef(false)
  const focusTitleRef = useRef<() => void>(() => titleRef.current?.focus())
  useEffect(() => {
    if (state.status !== 'loading' && focusTitleAfterLoad.current) {
      focusTitleAfterLoad.current = false
      focusTitleRef.current()
    }
  }, [state.status])

  // ---- A change from a card's ⋯ menu: re-read that one card ------------------------------------------
  // The list section: deep-link focus and a re-read card look for their card inside it.
  const listRef = useRef<HTMLElement>(null)
  const applyCard = useCallback((eventId: string, item: EventCardItem | null, checkin: CheckinState) => {
    setState((prev) =>
      prev.status !== 'ready'
        ? prev
        : {
            ...prev,
            // Back where a fresh load would put it (its date may have moved).
            items: orderByShownDate(replaceEventCard(prev.items, eventId, item, (_was, next) => next)),
            checkin: mergeCheckinState(prev.checkin, checkin),
          },
    )
  }, [])
  const listRoot = useCallback(() => listRef.current, [])

  // Variant D's selected tab (the reload focus target depends on it).
  const [tab, setTab] = useState<EventsTab>('search')
  // The heading a reload moves focus to: the list title, or — in the Calendar — the selected tab.
  const focusTitle = useCallback(() => {
    if (tab === 'calendar') document.getElementById(tabId(EVENTS_TABS_ID, 'calendar'))?.focus()
    else titleRef.current?.focus()
  }, [tab])
  useEffect(() => {
    focusTitleRef.current = focusTitle
  }, [focusTitle])
  const { notice, setNotice, onManaged } = useEventCardRefresh({
    supabase,
    surface: 'events_tab',
    userId,
    isGuest: isAnonymous,
    locale,
    timeoutMs: QUERY_TIMEOUT_MS,
    apply: applyCard,
    root: listRoot,
    focusHeading: focusTitle,
  })
  // The notice belongs to the signed-in account: another account (sign-in / switch) never finds the
  // previous one's sentence. Cleared during render (the "previous value" pattern), silently.
  const [noticeUser, setNoticeUser] = useState(userId)
  if (noticeUser !== userId) {
    setNoticeUser(userId)
    setNotice('')
  }

  const reload = useCallback(() => {
    // A new load replaces what the last card change announced.
    setNotice('')
    focusTitleAfterLoad.current = true
    setState({ status: 'loading' })
    void load()
  }, [load, setNotice])

  // ---- The in-panel admin views (Edit event / Add dates / Cancel date) -------------------------------
  const [adminView, setAdminView] = useState<EventAdminViewRequest | null>(null)
  const adminViewRef = useRef<EventAdminViewRequest | null>(null)
  useEffect(() => {
    adminViewRef.current = adminView
  }, [adminView])
  // Where the closed view sends focus, and the save to report once focus is back.
  const viewReturn = useRef<{ request: EventAdminViewRequest; change: EventCardChange | null } | null>(null)
  const openAdminView = useCallback((request: EventAdminViewRequest) => {
    adminViewRef.current = request
    setAdminView(request)
  }, [])
  const finishAdminView = useCallback((request: EventAdminViewRequest, change: EventCardChange | null) => {
    if (adminViewRef.current !== request) {
      // The view had already been left (a deep link, or the section left, while its save ran): the save still counts, once.
      if (change) request.onChanged(change)
      return
    }
    adminViewRef.current = null
    viewReturn.current = { request, change }
    setAdminView(null)
  }, [])
  useEffect(() => {
    const ret = viewReturn.current
    if (adminView || !ret) return
    viewReturn.current = null
    // Back on the agenda: focus the tile's ⋯ (its successor on screen if the tile was re-filed),
    // else the section heading; then the card's refresh path runs once (it keeps focus on that ⋯,
    // or moves it to the heading if the card left).
    const { request, change } = ret
    const sel = `[data-testid="event-menu-${CSS.escape(request.event.eventId)}"]`
    const onScreen = (el: Element) => !el.closest('[hidden]')
    const all = Array.from(listRef.current?.querySelectorAll<HTMLElement>(sel) ?? []).filter(onScreen)
    // The same tile (this date) first; else the event's tile now on screen.
    const trigger = all.find((el) => el.closest(`[data-occurrence-id="${CSS.escape(request.event.occurrenceId)}"]`)) ?? all[0]
    if (trigger) trigger.focus()
    else titleRef.current?.focus()
    if (change) request.onChanged(change)
  }, [adminView])
  // A deep link arriving while a view is open closes it, unsaved (the link's tile then takes focus).
  const [viewFocusArg, setViewFocusArg] = useState(focus)
  if (viewFocusArg !== focus) {
    setViewFocusArg(focus)
    if (focus && adminView) setAdminView(null)
  }

  // ---- Variant D: tabs, search, chips, one open tile, Calendar -----------------------------------
  const [query, setQuery] = useState('')
  // Filtering follows the deferred value (typing stays responsive); a cleared search applies at once.
  const deferredQuery = useDeferredValue(query)
  const filterQuery = query === '' ? '' : deferredQuery
  // The count (and the search log row) follow the search once typing pauses.
  const [settledQuery, setSettledQuery] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setSettledQuery(query), query === '' ? 0 : 700)
    return () => clearTimeout(id)
  }, [query])
  const [category, setCategory] = useState(ALL_CATEGORIES)
  const [chipsOpen, setChipsOpen] = useState(false)
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [calendar, setCalendar] = useState<CalendarState>({ status: 'idle' })
  const calendarFor = useRef<EventCardItem[] | null>(null)
  const [chosenDay, setChosenDay] = useState<string | null>(null)

  // One community.section.search row per settled, non-empty search: buckets only, never the text.
  // Logged when the settled text changes, not when the list or the chip does (they are read
  // through a ref).
  const searchContext = useRef({ items: [] as EventCardItem[], category: ALL_CATEGORIES as string })
  useEffect(() => {
    searchContext.current = { items: state.status === 'ready' ? state.items : [], category }
  }, [state, category])
  useEffect(() => {
    if (settledQuery.trim() === '') return
    const { items, category: chip } = searchContext.current
    logEvent('community.section.search', sectionSearchAttrs('events', settledQuery, filterEvents(items, settledQuery, chip).length))
  }, [settledQuery])

  const onTabChange = useCallback((next: EventsTab) => {
    setTab((prev) => {
      if (prev !== next) logEvent('nav.subtab.switch', { panel: 'events', subtab: next })
      return next
    })
  }, [])
  const onCategoryChange = useCallback((next: string) => {
    setCategory(next)
    logEvent('community.section.filter', { section: 'events', category: next })
  }, [])
  const onExpandedChange = useCallback((key: string | null, source: TileExpandSource) => {
    setExpandedKey(key)
    if (key) logEvent('community.tile.expand', { section: 'events', source })
  }, [])

  // The Calendar reads its dates when it is first shown, and again whenever the list changed.
  const loadCalendar = useCallback(
    async (items: EventCardItem[]) => {
      calendarFor.current = items
      setCalendar({ status: 'loading' })
      const nowMs = Date.now()
      try {
        // at_cap: the read returned its row limit, so later dates may be missing from the calendar.
        const attrs = { limit: CALENDAR_ROW_LIMIT, at_cap: false }
        const rows = await withMetric('events.calendar.load', attrs, async () => {
          const r = await loadCalendarOccurrences(supabase, items.map((i) => i.eventId), nowMs, QUERY_TIMEOUT_MS)
          attrs.at_cap = r.length >= CALENDAR_ROW_LIMIT
          return r
        })
        if (calendarFor.current !== items) return
        const days = buildCalendarDays(items, rows, nowMs)
        const shownIds = new Set(items.map((i) => i.occurrenceId))
        const others = days.flatMap((d) => d.items).filter((i) => i.cancelledShown === null && !shownIds.has(i.occurrenceId))
        const checkin = others.length
          ? await loadCheckinState(supabase, { userId, isGuest: isAnonymous, occurrenceIds: others.map((i) => i.occurrenceId), surface: 'events_tab', timeoutMs: QUERY_TIMEOUT_MS })
          : emptyCheckinState()
        if (calendarFor.current !== items) return
        const tz = items.find((i) => isKnownTimeZone(i.timeZone))?.timeZone ?? browserTimeZone()
        setCalendar({ status: 'ready', days, checkin, today: venueDateKey(new Date(nowMs).toISOString(), tz) })
      } catch (err) {
        if (calendarFor.current !== items) return
        logger.warn('events.calendar.load_failed', { code: (err as { code?: string })?.code ?? 'unknown' })
        setCalendar({ status: 'error' })
      }
    },
    [supabase, userId, isAnonymous],
  )
  useEffect(() => {
    if (tab !== 'calendar' || state.status !== 'ready' || calendarFor.current === state.items) return
    // The Calendar's read starts here (the tab was shown, or the list changed under it).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCalendar(state.items)
  }, [tab, state, loadCalendar])

  const onChooseDay = useCallback(
    (day: string) => {
      setChosenDay(day)
      if (calendar.status !== 'ready') return
      logEvent('events.calendar.day', { offset_bucket: dayOffsetBucket(daysBetween(calendar.today, day)) })
      // The chosen day's heading, or the next day that has dates.
      const target = calendar.days.find((d) => d.day >= day)
      const heading = target ? document.getElementById(`events-day-${target.day}`) : null
      const smooth = !prefersReducedMotion(document.documentElement.dataset.motion, window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      document.querySelector(`[data-day="${day}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: smooth ? 'smooth' : 'auto' })
      if (heading) {
        heading.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
        heading.focus({ preventScroll: true })
      }
    },
    [calendar],
  )

  // Apply the server's check_in answer to that card in place (the list, the member's place and
  // focus stay); re-read only when the answer is unknown.
  const onCheckedIn = useCallback((occurrenceId: string, result: string | null) => {
    if (checkinResultEffect(result) === null) {
      reload()
      return
    }
    setState((prev) => {
      if (prev.status !== 'ready') return prev
      const checkin = applyCheckinResult(prev.checkin, occurrenceId, result)
      return checkin ? { ...prev, checkin } : prev
    })
  }, [reload])

  // ---- Deep-link focus (#events?focus=event:<id>) ------------------------------------------------
  // Keyed on the focus object itself, not on mount: the feed panel and this subtab stay mounted
  // when a hashchange (a re-click in the reused preview tab) delivers a new focus.
  const pendingFocus = useRef<PendingFocus | null>(null)
  // The latest state for the arrival effect (synced first, in effect order, every commit).
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])
  const [focusMiss, setFocusMiss] = useState(false)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const highlightRef = useRef<HighlightHandle | null>(null)

  // Arrival: remember the target once, end any earlier highlight, and read the list fresh when one
  // is already on screen.
  useEffect(() => {
    if (!focus || focus.kind !== 'event' || pendingFocus.current?.target === focus) return
    const { pending, reread } = arriveFocus(focus, stateRef.current)
    if (supersedeFocus(pendingFocus, pending)) {
      logEvent('nav.deeplink.resolve', { kind: 'event', outcome: 'abandoned', panel: 'events' })
    }
    highlightRef.current = endHighlight(highlightRef.current, clearTimeout)
    // A link arriving from the URL (an external system) replaces the last miss line and highlight.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFocusMiss(false)
    setNotice('')
    setHighlightId(null)
    // The event's card is in the Search tab's full list: show it, with no search or chip hiding it.
    setTab('search')
    setQuery('')
    setSettledQuery('')
    setCategory(ALL_CATEGORIES)
    if (reread) {
      setState({ status: 'loading' })
      void load()
    }
  }, [focus, load, setNotice])

  // Leaving the tab with a focus still waiting: one `abandoned` row, so every followed link writes
  // exactly one nav.deeplink.resolve row.
  useEffect(
    () => () => {
      if (abandonFocus(pendingFocus)) {
        logEvent('nav.deeplink.resolve', { kind: 'event', outcome: 'abandoned', panel: 'events' })
      }
      highlightRef.current = endHighlight(highlightRef.current, clearTimeout)
    },
    [],
  )

  // Resolution: once that read settles — one row, then clear the focus so it never runs again.
  useEffect(() => {
    const taken = takeSettledFocus(pendingFocus, state)
    if (!taken) return
    const { target, decision } = taken
    logEvent('nav.deeplink.resolve', { kind: 'event', outcome: decision.outcome, panel: 'events' })
    setPanelParams((prev) => (prev.focus === target ? { ...prev, focus: undefined } : prev))
    if (decision.outcome === 'not_found') {
      // The outcome of the read that just settled.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFocusMiss(true)
      return
    }
    // Its Search-tab tile opens (one open at a time) and takes focus.
    setExpandedKey(`search:${decision.eventId}`)
    const card = listRef.current?.querySelector<HTMLElement>(`[data-events-panel="search"] [data-event-id="${CSS.escape(decision.eventId)}"]`)
    if (!card) return
    const reduceMotion = prefersReducedMotion(
      document.documentElement.dataset.motion,
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    )
    card.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
    card.focus({ preventScroll: true })
    setHighlightId(decision.eventId)
    // Ringed for 4 s or until the card loses focus, whichever comes first.
    const clear = () => {
      highlightRef.current = endHighlight(highlightRef.current, clearTimeout)
      setHighlightId(null)
    }
    card.addEventListener('blur', clear, { once: true })
    highlightRef.current = { timer: setTimeout(clear, 4000), detach: () => card.removeEventListener('blur', clear) }
  }, [state, setPanelParams])

  return (
    <EventsTabView
      onOpenAdminView={openAdminView}
      adminView={
        adminView && (
          <LazyEventAdminPanelView key={`${adminView.view.kind}:${adminView.event.occurrenceId}`} request={adminView} locale={locale} onDone={(change) => finishAdminView(adminView, change)} />
        )
      }
      state={state}
      locale={locale}
      onRetry={reload}
      onCheckedIn={onCheckedIn}
      titleRef={titleRef}
      announce={announce}
      focusMiss={focusMiss}
      highlightId={highlightId}
      listRef={listRef}
      onManaged={withFeedSync(onManaged, onEventChanged)}
      notice={notice}
      tab={tab}
      onTabChange={onTabChange}
      query={query}
      filterQuery={filterQuery}
      settledQuery={settledQuery}
      onQueryChange={setQuery}
      category={category}
      onCategoryChange={onCategoryChange}
      chipsOpen={chipsOpen}
      onSearchFocus={() => setChipsOpen(true)}
      expandedKey={expandedKey}
      onExpandedChange={onExpandedChange}
      calendar={calendar}
      chosenDay={chosenDay}
      onChooseDay={onChooseDay}
      onCalendarRetry={() => state.status === 'ready' && void loadCalendar(state.items)}
    />
  )
}
