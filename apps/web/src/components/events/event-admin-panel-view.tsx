'use client'

// apps/web/src/components/events/event-admin-panel-view.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Events section's in-panel admin views (variant C/D): Edit event, Add dates and Cancel date,
// chosen from a tile's ⋯ menu. Each is the SAME form the moderation console shows in a dialog
// (EventEditForm / EventDatesForm / useCancelDate), framed by EventAdminView (Back, h3, pinned
// footer) instead. `onDone(change)` = the view is finished: null for Back / Cancel, the change once
// a save went through (the section then returns focus to the tile's ⋯ and re-reads the card once).
// Loaded on first use (events-panel.tsx), so members never download it.

import { useRef, useState } from 'react'
import { format } from 'date-fns'
import type { Locale } from '@/lib/i18n'
import { eventFormT } from '@/lib/i18n-event-forms'
import { EventAdminView } from './event-form-ui'
import { EventEditForm } from './event-edit-dialog'
import { EventDatesForm, datesTitle } from './event-dates-dialog'
import { CancelDateView } from './cancel-date-confirm'
import type { EventAdminViewRequest, EventCardChange } from './event-card-admin-menu'

export function EventAdminPanelView({
  request,
  locale,
  onDone,
}: {
  request: EventAdminViewRequest
  locale: Locale
  onDone: (change: EventCardChange | null) => void
}) {
  const { event, view } = request
  // What the save did (set by onSaved / onAdded just before the form's onClose).
  const saved = useRef<EventCardChange | null>(null)
  // A save / cancel in flight: Back and Escape wait, so its outcome (close or error) is always seen.
  const [busy, setBusy] = useState(false)
  const back = () => onDone(null)
  const closeForm = () => onDone(saved.current)

  if (view.kind === 'edit') {
    return (
      <EventAdminView view="edit" title={eventFormT(locale, 'editTitle')} locale={locale} onBack={back} busy={busy}>
        <EventEditForm
          locale={locale}
          event={view.target}
          surface="feed_card"
          layout="view"
          onSaved={(action) => {
            saved.current = { kind: action === 'retire' ? 'retired' : 'updated' }
          }}
          onClose={closeForm}
          onBusyChange={setBusy}
        />
      </EventAdminView>
    )
  }
  if (view.kind === 'dates') {
    const target = { id: event.eventId, title: event.title, org_id: event.orgId, time_zone: event.timeZone }
    return (
      <EventAdminView view="dates" title={datesTitle(locale, target)} locale={locale} onBack={back} busy={busy}>
        <EventDatesForm
          locale={locale}
          event={target}
          initialDate={view.initialDate || format(new Date(), 'yyyy-MM-dd')}
          surface="feed_card"
          layout="view"
          onAdded={(changed) => {
            saved.current = { kind: 'dates_added', changed }
          }}
          onClose={closeForm}
          onBusyChange={setBusy}
        />
      </EventAdminView>
    )
  }
  return (
    <EventAdminView view="cancel" title={eventFormT(locale, 'cancelConfirmTitle')} locale={locale} onBack={back} busy={busy}>
      <CancelDateView
        target={{
          occurrenceId: event.occurrenceId,
          eventId: event.eventId,
          orgId: event.orgId,
          title: event.title,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          timeZone: event.timeZone,
        }}
        locale={locale}
        surface="feed_card"
        onClose={back}
        onCancelled={() => onDone({ kind: 'date_cancelled' })}
        onBusyChange={setBusy}
      />
    </EventAdminView>
  )
}
