'use client'

// apps/web/src/components/events/event-form-ui.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Building blocks shared by the event create / add-dates / edit dialogs: the dialog frame (Radix
// focus trap, translated close button, outside clicks keep the draft), the in-panel view frame the
// Events section shows the same forms in (EventAdminView: Back, an h3, a pinned footer), a labelled field error,
// the date + start + end inputs, the venue time-zone picker, and useOrgHasPin (reads ONLY the
// one organization's pin, to offer "Use the organization's location").

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { createClient } from '@/lib/supabase/client'
import { dir, type Locale } from '@/lib/i18n'
import { orgFormT } from '@/lib/i18n-org-forms'
import { eventFormT, type EventFormMessages } from '@/lib/i18n-event-forms'
import { communityT } from '@/lib/i18n-community-sections'
import { formatMessage } from '@/lib/format-message'
import { timeZoneOptions } from '@/lib/event-time'
import { withStartDate, type EventTimeDraft, type FieldError, type FieldErrors } from '@/lib/event-form-model'

export const FOCUS_RING =
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2'
export const PRIMARY =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60 ' +
  FOCUS_RING
export const SECONDARY =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-stone-500 bg-white px-4 text-sm font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-60 ' +
  FOCUS_RING
export const DANGER =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-red-700 bg-white px-4 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 ' +
  FOCUS_RING
export const INPUT =
  'block w-full min-h-10 rounded-lg border border-stone-500 bg-white px-3 text-sm text-stone-900 placeholder:text-stone-500 aria-[invalid=true]:border-red-700 ' +
  FOCUS_RING
export const LABEL = 'block text-sm font-medium text-stone-800'

/** The translated text of a field error. */
export function errorText(locale: Locale, e: FieldError): string {
  const template = eventFormT(locale, e.key)
  return e.vars ? formatMessage(template, e.vars) : template
}

export function FieldErrorText({ id, locale, error }: { id: string; locale: Locale; error?: FieldError | null }) {
  if (!error) return null
  return (
    <p id={id} className="text-sm text-red-700">
      {errorText(locale, error)}
    </p>
  )
}

/** aria props of an input whose error paragraph has id `errId`. */
export function invalidProps(errId: string, error?: FieldError | null, extraDescribedBy?: string) {
  const ids = [error ? errId : null, extraDescribedBy ?? null].filter(Boolean).join(' ')
  return {
    'aria-invalid': error ? (true as const) : undefined,
    'aria-describedby': ids || undefined,
  }
}

/** Visible "(required)" after a required field's label (the input also carries `required`). */
export function RequiredMark({ locale }: { locale: Locale }) {
  return <span className="font-normal text-stone-600"> ({orgFormT(locale, 'fieldRequired')})</span>
}

/**
 * Dialog frame for the event forms. Controlled (no DialogTrigger), so the opener restores focus
 * through `onCloseAutoFocus`. The content is portalled outside the translated tree, so it
 * carries its own lang / dir.
 */
export function EventDialog({
  open,
  onOpenChange,
  title,
  locale,
  onCloseAutoFocus,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  locale: Locale
  onCloseAutoFocus?: (event: Event) => void
  children: ReactNode
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideDefaultClose
        disableOutsideClose
        aria-describedby={undefined}
        lang={locale}
        dir={dir(locale)}
        onCloseAutoFocus={onCloseAutoFocus}
        className="max-h-[90vh] max-w-lg scroll-pt-16 overflow-y-auto bg-white p-0"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-3">
          <DialogTitle className="text-base font-bold text-stone-900">{title}</DialogTitle>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-lg text-stone-700 hover:bg-stone-100 ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">{orgFormT(locale, 'panelClose')}</span>
          </button>
        </div>
        <div className="px-5 pb-5 pt-4">{children}</div>
      </DialogContent>
    </Dialog>
  )
}

/** Where an event form is shown: the moderation console's dialog, or the Events section's
 *  in-panel view (its footer pinned to the bottom of the section). */
export type FormLayout = 'dialog' | 'view'

const VIEW_RING =
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2'
const VIEW_BUTTON =
  'inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold aria-disabled:opacity-60 forced-colors:border forced-colors:aria-disabled:text-[GrayText] ' +
  VIEW_RING

/** The footer row and its button classes for a layout (dialog = unchanged). */
export function footerClasses(layout: FormLayout) {
  return layout === 'view'
    ? {
        // Pinned: sticky to the bottom of the section's scroller, lifted by the keyboard's overlap
        // (--kb-inset, set by EventAdminView) and clear of the home indicator.
        bar: 'sticky bottom-[var(--kb-inset,0px)] z-10 -mx-1 mt-4 flex gap-2 border-t border-stone-200 bg-white px-1 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_1.5rem_0_0_white]',
        primary: `${VIEW_BUTTON} bg-brand text-white hover:bg-brand-hover`,
        secondary: `${VIEW_BUTTON} border border-stone-500 bg-white text-stone-900 hover:bg-stone-100`,
        danger: `${VIEW_BUTTON} border border-red-700 bg-white text-red-700 hover:bg-red-50`,
      }
    : { bar: 'flex flex-wrap justify-end gap-2 pt-1', primary: PRIMARY, secondary: SECONDARY, danger: DANGER }
}

/** How far the on-screen keyboard covers the bottom of the layout viewport (0 without one). */
export function keyboardInset(innerHeight: number, vv: { height: number; offsetTop: number } | null): number {
  if (!vv) return 0
  return Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop))
}

/**
 * The Events section's in-panel frame for an event form (variant C/D): Back, the view's h3 (focused
 * when the view opens) and the form, whose footer is pinned. Escape is Back unless a field is
 * mid-composition (IME). Not a dialog: no overlay, no focus trap — the section h2 stays above it.
 */
export function EventAdminView({
  title,
  locale,
  onBack,
  view,
  busy = false,
  children,
}: {
  title: string
  locale: Locale
  onBack: () => void
  /** data-view label (edit / dates / cancel). */
  view: string
  /** A save / cancel is in flight: Back and Escape wait for its outcome (Back stays focusable). */
  busy?: boolean
  children: ReactNode
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [kb, setKb] = useState(0)
  useEffect(() => {
    headingRef.current?.focus()
  }, [])
  useEffect(() => {
    const vv = typeof window === 'undefined' ? null : window.visualViewport
    if (!vv) return
    const update = () => setKb(keyboardInset(window.innerHeight, vv))
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])
  return (
    <section
      aria-labelledby="event-admin-view-title"
      data-testid="event-admin-view"
      data-view={view}
      lang={locale}
      dir={dir(locale)}
      style={{ '--kb-inset': `${kb}px` } as CSSProperties}
      className="flex flex-col"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.defaultPrevented || e.nativeEvent.isComposing) return
        e.preventDefault()
        if (!busy) onBack()
      }}
    >
      <button
        type="button"
        data-control="view-back"
        aria-disabled={busy || undefined}
        onClick={() => {
          if (!busy) onBack()
        }}
        className={`-ms-2 inline-flex min-h-11 items-center gap-1 self-start rounded-lg px-2 text-sm font-semibold text-stone-900 hover:bg-stone-100 ${VIEW_RING}`}
      >
        <ChevronLeft className="h-4 w-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
        {communityT(locale, 'viewBack')}
      </button>
      <h3
        id="event-admin-view-title"
        ref={headingRef}
        tabIndex={-1}
        className={`mt-1 mb-3 break-words rounded text-lg font-bold text-stone-900 ${VIEW_RING}`}
      >
        {title}
      </h3>
      {children}
    </section>
  )
}

type TimeField = 'date' | 'start' | 'endDate' | 'end'

/** Start date + start time + end date + end time of one event date (local wall clock in the
 *  venue zone). The end date follows the start date until the admin changes it (overnight). */
export function TimeFields({
  idPrefix,
  locale,
  value,
  onChange,
  errors,
  refs,
  describedBy,
}: {
  idPrefix: string
  locale: Locale
  value: EventTimeDraft
  onChange: (next: EventTimeDraft) => void
  errors: FieldErrors
  refs?: Partial<Record<TimeField, Ref<HTMLInputElement>>>
  /** Id of a note (e.g. the time-zone line) every time input is described by. */
  describedBy?: string
}) {
  const fields: Array<{ field: TimeField; label: keyof EventFormMessages; type: 'date' | 'time' }> = [
    { field: 'date', label: 'fieldDate', type: 'date' },
    { field: 'start', label: 'fieldStart', type: 'time' },
    { field: 'endDate', label: 'fieldEndDate', type: 'date' },
    { field: 'end', label: 'fieldEnd', type: 'time' },
  ]
  const change = (field: TimeField, v: string) =>
    onChange(field === 'date' ? withStartDate(value, v) : { ...value, [field]: v })
  return (
    <div className="grid grid-cols-2 gap-3">
      {fields.map(({ field, label, type }) => {
        const id = `${idPrefix}-${field}`
        const errId = `${id}-err`
        return (
          <div key={field} className="space-y-1">
            <label htmlFor={id} className={LABEL}>
              {eventFormT(locale, label)}
              <RequiredMark locale={locale} />
            </label>
            <input
              id={id}
              ref={refs?.[field]}
              type={type}
              required
              min={field === 'endDate' ? value.date || undefined : undefined}
              value={value[field]}
              onChange={(e) => change(field, e.target.value)}
              className={INPUT}
              {...invalidProps(errId, errors[field], describedBy)}
            />
            <FieldErrorText id={errId} locale={locale} error={errors[field]} />
          </div>
        )
      })}
    </div>
  )
}

/** Venue time-zone picker: common US zones first, then every IANA zone. */
export function TimeZoneSelect({
  id,
  locale,
  value,
  onChange,
  error,
  selectRef,
}: {
  id: string
  locale: Locale
  value: string
  onChange: (tz: string) => void
  error?: FieldError | null
  selectRef?: Ref<HTMLSelectElement>
}) {
  const options = useMemo(() => timeZoneOptions(locale, value), [locale, value])
  const errId = `${id}-err`
  const hintId = `${id}-hint`
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={LABEL}>
        {eventFormT(locale, 'fieldTimeZone')}
      </label>
      <select
        id={id}
        ref={selectRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT}
        {...invalidProps(errId, error, hintId)}
      >
        <optgroup label={eventFormT(locale, 'zoneCommonGroup')}>
          {options.common.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </optgroup>
        <optgroup label={eventFormT(locale, 'zoneAllGroup')}>
          {options.all.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </optgroup>
      </select>
      <p id={hintId} className="text-xs text-stone-600">
        {eventFormT(locale, 'zoneHint')}
      </p>
      <FieldErrorText id={errId} locale={locale} error={error} />
    </div>
  )
}

/**
 * Whether the organization has a map pin: true / false, or null while loading. Reads only
 * `organizations.location` of that one org (RLS: active org public, or platform admin).
 */
export function useOrgHasPin(orgId: string | null): boolean | null {
  const supabase = useMemo(() => createClient(), [])
  const [state, setState] = useState<{ orgId: string; hasPin: boolean } | null>(null)
  useEffect(() => {
    if (!orgId) return
    let cancelled = false
    void supabase
      .from('organizations')
      .select('id, location')
      .eq('id', orgId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!cancelled) setState({ orgId, hasPin: !error && data?.location != null })
      })
    return () => {
      cancelled = true
    }
  }, [supabase, orgId])
  return state && state.orgId === orgId ? state.hasPin : null
}
