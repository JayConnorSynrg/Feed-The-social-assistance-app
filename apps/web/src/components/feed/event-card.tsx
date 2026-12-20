'use client'

// event-card.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The one event card members see — in the ranked community feed (W1.6b) and in the Events section.
// It shows the event's next shown date (one card per event), its repeat pattern ("Every week on
// Saturday · Next: Sat, Oct 24"), the cancelled date that comes before it ("Sat, Oct 10
// cancelled — next: Sat, Oct 24"), and the check-in state from computeCheckinButton. "Check in" /
// "Check in early" opens the inline check-in step (components/events/event-checkin-step.tsx) in the
// card — tap 1; its submit is tap 2 (owner decision 1a: the pull-up sheet is gone everywhere).
// In the Events section (surface 'events-tab') the card is variant D's tile
// (docs/design/mobile/sections): a date block, the action bar (Check in + Details) and a region that
// expands in place (the check-in step, capacity, notes); the section keeps one tile open at a time
// (expanded / onExpandedChange). In the feed digest the card keeps its feed layout.
// A platform admin or an admin of the event's organization also gets the card's ⋯ menu (edit the
// event, add dates, cancel this date, Edit in admin — components/events/event-card-admin-menu.tsx);
// everyone else sees no menu.

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Calendar, CalendarClock, CalendarX, Check, MapPin, Repeat, Users } from 'lucide-react'
import { EventCheckinStep } from '@/components/events/event-checkin-step'
import { headerTapToggles, TileActionBar, TileDetailsButton } from '@/components/community/tile'
import {
  computeCheckinButton,
  type MyCheckinStatus,
  type OccurrenceStatus,
} from '@/lib/event-checkin'
import {
  type EventCardItem,
  eventCancelledLine,
  eventCardDay,
  eventCardHasDate,
  eventRepeatLine,
  eventTimingLabel,
  distanceBucketLabel,
} from '@/components/feed/post-model'
import { dir, type Locale } from '@/lib/i18n'
import { formatCalendarDate, formatEventWhen, isKnownTimeZone, venueDateKey } from '@/lib/event-time'
import { checkinButtonLabel, eventFormT, eventTypeColor, eventTypeLabel } from '@/lib/i18n-event-forms'
import { formatMessage } from '@/lib/format-message'
import { eventMemberT } from '@/lib/i18n-event-member'
import { communityT } from '@/lib/i18n-community-sections'
import { EventCardAdminMenu, type EventCardChange, type EventMenuSource } from '@/components/events/event-card-admin-menu'

/** What opened a tile (community.tile.expand source). */
export type TileExpandSource = 'details' | 'header' | 'checkin'

export interface EventCardProps {
  event: EventCardItem
  /** The viewer's locale (useProfileLocale); the card sets lang/dir from it. */
  locale: Locale
  /** 'feed' adds the "Event" marker (the card sits among posts) and the distance bucket. */
  surface: 'feed' | 'events-tab'
  /** Card title level: h3 in the feed, h4 under the Events tab's day-group h3. */
  headingLevel?: 3 | 4
  /** Coarse distance bucket from ranked_feed_v2 (feed only). */
  distanceBucket?: string | null
  /** The member's own check-in state for this date ('none' for guests). */
  myStatus: MyCheckinStatus
  /** True when the member already spent their one anonymous check-in here. */
  anonymousClaimed: boolean
  /** After a check-in: the date's id and the check_in answer — at once when the answer is known;
   *  when it is unknown (null, the caller re-reads) once the step closes, so the confirmation stays
   *  on screen until then. */
  onCheckedIn: (occurrenceId: string, result: string | null) => void
  /** The clock the card reads (tests); defaults to the time the card mounts. */
  now?: number
  /** The viewer's zone (tests); defaults to the browser's. */
  viewerTz?: string
  /** A deep link (#events?focus=event:<id>) brought this card into view: a lime ring marks it. */
  highlighted?: boolean
  /** Its admin changed the event from the card's ⋯ menu: the owner re-reads this card. */
  onManaged?: (eventId: string, change: EventCardChange) => void
  /** Events section: the tile is open (the section keeps one open at a time). */
  expanded?: boolean
  /** Events section: open / close this tile. */
  onExpandedChange?: (next: boolean, source: TileExpandSource) => void
}

/** The deep-link highlight: a lime-700 ring outside the card (4.96:1 on the white offset, 4.75:1 on
 *  stone-50 — WCAG 1.4.11), fading in only when motion is allowed. */
export const EVENT_CARD_HIGHLIGHT = 'ring-4 ring-lime-700 ring-offset-2 motion-safe:transition-shadow motion-safe:duration-300'

/** True when focus is inside the event's card under `root` (a re-read that removes the card must
 *  then move focus somewhere that still exists). */
export function eventCardHasFocus(root: ParentNode | null, eventId: string, active: Element | null): boolean {
  if (!root || !active) return false
  const card = root.querySelector(`[data-event-id="${CSS.escape(eventId)}"]`)
  return card?.contains(active) ?? false
}

/** The admin.nav.edit_in_admin source of "Edit in admin" in an event card's ⋯ menu. */
export function eventAdminSource(surface: EventCardProps['surface']): EventMenuSource {
  return surface === 'feed' ? 'feed_event_menu' : 'events_panel_menu'
}

export function EventCard({
  event,
  locale,
  surface,
  headingLevel = 3,
  distanceBucket = null,
  myStatus,
  anonymousClaimed,
  onCheckedIn,
  now,
  viewerTz,
  highlighted = false,
  onManaged,
  expanded: expandedProp,
  onExpandedChange,
}: EventCardProps) {
  const isTile = surface === 'events-tab'
  // The inline check-in step (tap 1 opened it). In the feed the step is the card's only expansion.
  const [stepOpen, setStepOpen] = useState(false)
  const expanded = isTile ? (expandedProp ?? false) : stepOpen
  // The section closed this tile (another one opened): its step closes with it.
  if (isTile && !expanded && stepOpen) setStepOpen(false)

  const titleId = useId()
  const regionId = useId()
  const articleRef = useRef<HTMLElement>(null)
  const stepHeadingRef = useRef<HTMLParagraphElement>(null)
  const checkinButtonRef = useRef<HTMLButtonElement>(null)
  const detailsRef = useRef<HTMLButtonElement>(null)
  const focusStep = useRef(false)
  // The step was closed from inside it: focus returns to the Check in button once it is back.
  const focusButton = useRef(false)
  // A check-in whose answer is unknown is reported when the step closes (the caller re-reads, and
  // the confirmation stays on screen until then).
  const unknownResult = useRef(false)

  useEffect(() => {
    if (stepOpen && focusStep.current) {
      focusStep.current = false
      stepHeadingRef.current?.focus()
    }
    if (!stepOpen && focusButton.current) {
      focusButton.current = false
      ;(checkinButtonRef.current ?? articleRef.current)?.focus()
    }
    if (!stepOpen && unknownResult.current) {
      unknownResult.current = false
      onCheckedIn(event.occurrenceId, null)
    }
  }, [stepOpen, onCheckedIn, event.occurrenceId])
  // The card leaves while the answer is still unknown (e.g. the list re-read, or the section closed):
  // report it once on the way out, so the caller still re-reads the date.
  const reportUnknown = useRef(() => {})
  useEffect(() => {
    reportUnknown.current = () => onCheckedIn(event.occurrenceId, null)
  }, [onCheckedIn, event.occurrenceId])
  useEffect(() => {
    const pending = unknownResult
    const report = reportUnknown
    return () => {
      if (!pending.current) return
      pending.current = false
      report.current()
    }
  }, [])

  // Mount-time "now" (lazy initializer — pure at render; a load remounts the card with a fresh
  // clock). Drives the check-in window + timing label.
  const [nowMs] = useState(() => now ?? Date.now())
  const Title = headingLevel === 4 ? 'h4' : 'h3'
  const startsAtMs = new Date(event.startsAt).getTime()
  const endsAtMs = new Date(event.endsAt).getTime()
  const typeLabel = eventTypeLabel(event.eventType, locale)
  // When the cancelled notice names the next date, the time line gives only its times (the date
  // is read once, in the notice).
  const when = formatEventWhen(event.startsAt, event.endsAt, event.timeZone, locale, {
    viewerTz,
    timeOnly: event.cancelledShown === 'next',
  })
  const location = [event.locationName, event.city, event.state].filter(Boolean).join(', ')
  const distanceLabel = surface === 'feed' ? distanceBucketLabel(distanceBucket, locale) : null
  const timing = eventTimingLabel(nowMs, startsAtMs, endsAtMs, locale)
  const repeatLine = eventRepeatLine(event, locale, viewerTz)
  const cancelledLine = eventCancelledLine(event, locale, viewerTz)
  // A card whose shown date was cancelled times the next date (when there is one) but offers no
  // check-in: the date it was listed for is not happening, and the next one is checked in to from
  // its own card once it is posted.
  const hasDate = eventCardHasDate(event)
  const offersCheckin = event.cancelledShown === null

  const btn = computeCheckinButton({
    status: event.status as OccurrenceStatus,
    startsAtMs,
    endsAtMs,
    myStatus,
    nowMs,
    anonymousClaimed,
  })

  const openStep = () => {
    focusStep.current = true
    setStepOpen(true)
    if (isTile && !expanded) onExpandedChange?.(true, 'checkin')
  }
  const closeStep = () => {
    // The check-in button comes back (in the bar or the card): focus returns to it (to the card when
    // a recorded check-in turned the button into a state pill).
    focusButton.current = true
    setStepOpen(false)
  }
  const toggleTile = (source: TileExpandSource) => {
    if (expanded) setStepOpen(false)
    onExpandedChange?.(!expanded, source)
  }
  const onDone = useCallback(
    (result: string | null) => {
      if (result === null) unknownResult.current = true
      else onCheckedIn(event.occurrenceId, result)
    },
    [onCheckedIn, event.occurrenceId],
  )

  const live = hasDate && timing.isLive
  const buttonLabel = checkinButtonLabel(btn.kind, btn.label, locale)

  // The check-in control: the button (tap 1) or the state pill. While the step is open it replaces
  // the button, so the card has one check-in control.
  const checkinControl: ReactNode =
    !offersCheckin || stepOpen ? null : btn.actionable ? (
      <button
        ref={checkinButtonRef}
        type="button"
        data-control="checkin"
        onClick={openStep}
        className={
          isTile
            ? 'flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#4a5d23] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#3d4d1c] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2'
            : 'self-start min-h-11 text-sm font-semibold px-4 rounded-xl bg-[#4a5d23] hover:bg-[#3d4d1c] text-white transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2'
        }
      >
        {isTile && <Check className="h-4 w-4" aria-hidden="true" />}
        {buttonLabel}
      </button>
    ) : (
      <span
        className={`${isTile ? 'flex min-h-11 items-center justify-center text-center' : 'self-start'} text-xs font-semibold px-3 py-1.5 rounded-xl ${
          btn.kind === 'attended' || btn.kind === 'checked_early' || btn.kind === 'anonymous'
            ? 'bg-lime-100 text-lime-800'
            : 'bg-stone-100 text-stone-700'
        }`}
      >
        {buttonLabel}
      </span>
    )

  const step = stepOpen ? (
    <EventCheckinStep
      ref={stepHeadingRef}
      occurrenceId={event.occurrenceId}
      locale={locale}
      confirmsPresence={btn.confirmsPresence}
      hasTrackedRow={myStatus !== 'none'}
      when={when.text}
      place={event.locationName}
      onDone={onDone}
      onCancel={closeStep}
    />
  ) : null

  const capacityLine = event.capacity != null && (
    <div className="flex items-center gap-1.5 text-xs text-stone-700">
      <Users className="w-3.5 h-3.5 text-stone-600 flex-shrink-0" aria-hidden="true" />
      <span>{formatMessage(eventMemberT(locale, 'cardCapacity'), { n: event.capacity })}</span>
    </div>
  )
  const notesLine = event.notes && <p className="text-xs text-stone-700 leading-relaxed">{event.notes}</p>
  const repeat = repeatLine && (
    <p className="flex items-start gap-1.5 text-sm text-stone-700" data-testid="event-repeat">
      <Repeat className="w-3.5 h-3.5 mt-0.5 text-stone-600 flex-shrink-0" aria-hidden="true" />
      <span>{repeatLine}</span>
    </p>
  )
  const cancelled = cancelledLine && (
    <p
      className="flex items-start gap-1.5 text-sm font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1"
      data-testid="event-cancelled"
    >
      <CalendarX className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" aria-hidden="true" />
      <span>{cancelledLine}</span>
    </p>
  )
  const whenLine = hasDate && (
    <div className="flex items-start gap-1.5 text-sm text-stone-700">
      <Calendar className="w-3.5 h-3.5 mt-0.5 text-stone-600 flex-shrink-0" aria-hidden="true" />
      <span>
        {when.text}
        {when.venue && <span className="block text-xs text-stone-600">{when.venue}</span>}
        {!timing.isLive && <span className="block text-stone-600">{timing.label}</span>}
      </span>
    </div>
  )
  const locationLine = location && (
    <div className="flex items-start gap-1.5 text-sm text-stone-700">
      <MapPin className="w-3.5 h-3.5 mt-0.5 text-stone-600 flex-shrink-0" aria-hidden="true" />
      <span>
        {location}
        {distanceLabel && <span className="text-stone-600"> · {distanceLabel}</span>}
      </span>
    </div>
  )
  const liveBadge = live && (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-[#4a5d23] px-2 py-0.5 rounded-full">
      <CalendarClock className="w-3 h-3" aria-hidden="true" /> {timing.label}
    </span>
  )
  const extraBadge = event.isExtraDate && (
    <span className="text-xs font-semibold text-stone-700 bg-stone-200 px-2 py-0.5 rounded-full">{eventFormT(locale, 'extraDateBadge')}</span>
  )
  const walkIn = !event.requiresRegistration && (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-800">{eventFormT(locale, 'cardWalkIn')}</span>
  )
  const adminMenu = (
    <EventCardAdminMenu event={event} locale={locale} source={eventAdminSource(surface)} onChanged={onManaged} variant={isTile ? 'popover' : 'menu'} />
  )
  const ring = highlighted ? ` ${EVENT_CARD_HIGHLIGHT}` : ''

  if (isTile) {
    const tz = isKnownTimeZone(event.timeZone) ? event.timeZone : 'UTC'
    const dayKey = venueDateKey(eventCardDay(event), tz)
    return (
      <article
        ref={articleRef}
        tabIndex={-1}
        aria-labelledby={titleId}
        lang={locale}
        dir={dir(locale)}
        data-event-id={event.eventId}
        data-occurrence-id={event.occurrenceId}
        className={`bg-white/95 border rounded-2xl shadow-sm flex flex-col focus:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 ${
          // Open: a lime-700 ring, and a thicker border in Windows forced-colors (shadows are dropped).
          expanded ? 'ring-2 ring-lime-700 forced-colors:border-[3px] md:col-span-2' : 'border-stone-200'
        }${ring}`}
      >
        <div
          data-tile-header=""
          className="flex gap-3 p-4"
          onClick={(e) => {
            if (!headerTapToggles(e)) return
            toggleTile('header')
            detailsRef.current?.focus()
          }}
        >
          <div aria-hidden="true" className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl text-white ${offersCheckin ? 'bg-[#4a5d23]' : 'bg-stone-500'}`}>
            <span className="text-xs font-semibold leading-none">{formatCalendarDate(dayKey, locale, { weekday: 'short' })}</span>
            <span className="text-xl font-bold leading-tight">{formatCalendarDate(dayKey, locale, { day: 'numeric' })}</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-start justify-between gap-2">
              <Title id={titleId} className="min-w-0 break-words text-base font-semibold leading-snug text-stone-900">
                {event.title}
              </Title>
              {adminMenu}
            </div>
            {event.orgName && <p className="text-xs font-medium text-stone-700">{event.orgName}</p>}
            {repeat}
            {cancelled}
            {whenLine}
            {locationLine}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${eventTypeColor(event.eventType)}`}>{typeLabel}</span>
              {walkIn}
              {liveBadge}
              {extraBadge}
            </div>
          </div>
        </div>
        <TileActionBar>
          {/* While the step is open its button's cell stays (empty, inert), so Details does not slide
              under the finger: a second tap of a double tap lands on nothing. */}
          {checkinControl ?? (stepOpen ? <span aria-hidden="true" data-testid="checkin-slot" /> : null)}
          <TileDetailsButton
            ref={detailsRef}
            expanded={expanded}
            controls={regionId}
            label={communityT(locale, expanded ? 'hideDetails' : 'details')}
            itemName={event.title}
            onToggle={() => toggleTile('details')}
            wide={checkinControl === null && !stepOpen}
          />
        </TileActionBar>
        <div id={regionId} hidden={!expanded} className="flex flex-col gap-3 border-t border-stone-200 px-4 py-3 empty:hidden">
          {step}
          {capacityLine}
          {notesLine}
        </div>
      </article>
    )
  }

  return (
    <article
      ref={articleRef}
      tabIndex={-1}
      aria-labelledby={titleId}
      lang={locale}
      dir={dir(locale)}
      data-event-id={event.eventId}
      className={`bg-stone-50/95 border border-stone-200 rounded-2xl p-5 shadow-sm flex flex-col gap-2 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700${ring}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-lime-800 bg-lime-100 px-2 py-0.5 rounded-full">
          <Calendar className="w-3 h-3" aria-hidden="true" /> {eventFormT(locale, 'cardEventBadge')}
        </span>
        {liveBadge}
        {extraBadge}
      </div>

      {event.orgName && <p className="text-xs text-stone-600 font-medium">{event.orgName}</p>}

      <div className="flex items-start justify-between gap-3">
        <Title id={titleId} className="text-base font-semibold text-stone-900 leading-snug">{event.title}</Title>
        <div className="flex flex-shrink-0 items-center gap-1">
          <span className={`flex-shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full ${eventTypeColor(event.eventType)}`}>
            {typeLabel}
          </span>
          {/* Organization / platform admins only (after hydration); nothing for anyone else. */}
          {adminMenu}
        </div>
      </div>

      {repeat}
      {cancelled}
      {whenLine}
      {locationLine}
      {capacityLine}
      {notesLine}
      {walkIn && <span className="self-start">{walkIn}</span>}
      {checkinControl}
      {step}
    </article>
  )
}
