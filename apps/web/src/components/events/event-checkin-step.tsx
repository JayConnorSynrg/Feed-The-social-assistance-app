'use client'

// components/events/event-checkin-step.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The inline check-in step (docs/design/mobile/sections D; owner decision 1a: it replaces the
// pull-up CheckinSheet everywhere — the Events section's tiles and the feed digest's event card).
// The card's "Check in" / "Check in early" opens this step (tap 1); its submit records the check-in
// (tap 2). Rules are unchanged from the sheet: household 1..20, the anonymous option only in the
// window and only without a tracked row (M2), every write through the check_in SECDEF RPC, a guest
// gets the create-account prompt, a logged-out visitor a sign-in link. A confirmed submit records
// exactly once: a synchronous single-flight gate drops a second tap before the first answer, so a
// double tap writes one check-in and one events.checkin.submit row. Success moves focus to the
// success message.

import { forwardRef, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { CalendarCheck, CheckCircle2, Loader2, Minus, Plus, Users } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/hooks/use-auth'
import { withMetric } from '@/lib/logger'
import { CreateAccountPrompt } from '@/components/guest/create-account-prompt'
import { HOUSEHOLD_MAX, HOUSEHOLD_MIN } from '@/lib/event-checkin'
import type { Locale } from '@/lib/i18n'
import { eventFormT } from '@/lib/i18n-event-forms'
import { formatMessage } from '@/lib/format-message'
import { checkinErrorKey, eventMemberT, type EventMemberMessages } from '@/lib/i18n-event-member'
import { communityT } from '@/lib/i18n-community-sections'
import { cardT } from '@/lib/i18n-feed-card'

/** The check_in answers (supabase check_in RPC); anything else is logged as 'unknown'. */
const CHECKIN_OUTCOMES = new Set(['early', 'already_early', 'confirmed', 'already_confirmed', 'confirmed_anonymous'])

/** A gate that lets one run through at a time: a call made while one is running is dropped (the
 *  flag flips synchronously, before the first await, so a double tap never starts a second). */
export function createSingleFlight() {
  let running = false
  return async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    if (running) return undefined
    running = true
    try {
      return await fn()
    } finally {
      running = false
    }
  }
}

export type CheckinSubmitAnswer = { ok: true; result: string | null } | { ok: false; error: keyof EventMemberMessages }

type CheckinRpc = (args: { p_occurrence: string; p_household_size: number; p_anonymous: boolean }) => PromiseLike<{
  data: unknown
  error: { message: string } | null
}>

/**
 * One check_in call wrapped in one events.checkin.submit wide event (state, outcome, error_class —
 * closed values; never the member's input). A request cut off by a re-render (AbortError) is
 * treated as recorded with an unknown answer (the caller re-reads).
 */
export async function submitCheckin(
  rpc: CheckinRpc,
  args: { occurrenceId: string; householdSize: number; anonymous: boolean; confirmsPresence: boolean },
): Promise<CheckinSubmitAnswer> {
  const attrs: Record<string, string> = {
    state: args.confirmsPresence ? 'in_window' : 'early',
    outcome: 'unknown',
    error_class: 'none',
  }
  try {
    return await withMetric('events.checkin.submit', attrs, async (): Promise<CheckinSubmitAnswer> => {
      try {
        const { data, error } = await rpc({
          p_occurrence: args.occurrenceId,
          p_household_size: args.householdSize,
          p_anonymous: args.anonymous,
        })
        if (error) {
          attrs.outcome = 'refused'
          attrs.error_class = checkinErrorKey(error.message)
          return { ok: false, error: checkinErrorKey(error.message) }
        }
        const result = typeof data === 'string' ? data : null
        attrs.outcome = result && CHECKIN_OUTCOMES.has(result) ? result : 'unknown'
        return { ok: true, result }
      } catch (err) {
        // Next.js may abort the fetch on re-render — treat AbortError as success (unknown answer).
        if ((err instanceof DOMException && err.name === 'AbortError') || (err instanceof Error && err.message.includes('signal'))) {
          attrs.outcome = 'aborted'
          return { ok: true, result: null }
        }
        attrs.outcome = 'failed'
        attrs.error_class = 'errGeneric'
        throw err
      }
    })
  } catch {
    return { ok: false, error: 'errGeneric' }
  }
}

export interface EventCheckinStepProps {
  occurrenceId: string
  locale: Locale
  /** In the window (confirms presence) or early. */
  confirmsPresence: boolean
  /** The member already holds a tracked row here: the anonymous option is hidden (M2). */
  hasTrackedRow: boolean
  /** The date, time and place the step names (already formatted). */
  when: string
  place: string | null
  /** A check-in was recorded: the check_in answer (null = unknown). */
  onDone: (result: string | null) => void
  /** Closes the step. Every branch (guest, signed out, form, error, success) offers it. */
  onCancel: () => void
}

/** The step; its ref is the step heading (focused when the step opens). */
export const EventCheckinStep = forwardRef<HTMLParagraphElement, EventCheckinStepProps>(function EventCheckinStep(
  { occurrenceId, locale, confirmsPresence, hasTrackedRow, when, place, onDone, onCancel },
  headingRef,
) {
  const { user, isAnonymous } = useAuth()
  const [householdSize, setHouseholdSize] = useState(HOUSEHOLD_MIN)
  // Tracked by default (R7): anonymous is opt-in and does not count toward attendance or badges.
  const [anonymous, setAnonymous] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<keyof EventMemberMessages | null>(null)
  const [result, setResult] = useState<{ kind: string | null } | null>(null)
  const successRef = useRef<HTMLParagraphElement>(null)
  const flight = useRef(createSingleFlight())

  useEffect(() => {
    if (result) successRef.current?.focus()
  }, [result])

  const t = (key: keyof EventMemberMessages) => eventMemberT(locale, key)
  const actionLabel = eventFormT(locale, confirmsPresence ? 'checkinHere' : 'checkinEarly')

  const submit = useCallback(() => {
    void flight.current(async () => {
      setSubmitting(true)
      setError(null)
      const supabase = createClient()
      const answer = await submitCheckin((args) => supabase.rpc('check_in', args), {
        occurrenceId,
        householdSize,
        anonymous,
        confirmsPresence,
      })
      setSubmitting(false)
      if (!answer.ok) {
        setError(answer.error)
        return
      }
      setResult({ kind: answer.result })
      onDone(answer.result)
    })
  }, [occurrenceId, householdSize, anonymous, confirmsPresence, onDone])

  const focusRing = 'rounded focus:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2'
  const secondary =
    'min-h-11 rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2'

  const cancelButton = (
    <button type="button" data-control="checkin-cancel" onClick={onCancel} className={secondary}>
      {communityT(locale, 'cancel')}
    </button>
  )

  if (result) {
    const isAnon = result.kind === 'confirmed_anonymous'
    const isEarly = result.kind === 'early' || result.kind === 'already_early'
    const Icon = isEarly ? CalendarCheck : CheckCircle2
    return (
      <div data-testid="checkin-done" className="flex flex-col items-center gap-2 rounded-xl bg-lime-50 px-4 py-5 text-center">
        <Icon className="h-10 w-10 text-lime-700" aria-hidden="true" />
        <p ref={successRef} tabIndex={-1} className={`text-base font-semibold text-stone-900 ${focusRing}`}>
          {isAnon ? eventFormT(locale, 'checkinAnonymous') : isEarly ? t('successEarlyTitle') : t('successTitle')}
        </p>
        <p className="text-sm text-stone-700">
          {isAnon
            ? t('successAnonBody')
            : isEarly
              ? formatMessage(t('successEarlyBody'), { here: eventFormT(locale, 'checkinHere') })
              : t('successBody')}
        </p>
        <button type="button" data-control="checkin-close" onClick={onCancel} className={`mt-1 ${secondary}`}>
          {cardT(locale, 'close')}
        </button>
      </div>
    )
  }

  return (
    <div role="group" aria-labelledby={`checkin-step-${occurrenceId}`} data-testid="checkin-step" className="flex flex-col gap-4 rounded-xl border border-lime-200 bg-lime-50/70 p-4">
      <div>
        <p id={`checkin-step-${occurrenceId}`} ref={headingRef} tabIndex={-1} className={`text-sm font-semibold text-stone-900 ${focusRing}`}>
          {actionLabel}
        </p>
        <p className="text-sm text-stone-700">{when}</p>
        {place && <p className="text-sm text-stone-700">{place}</p>}
      </div>

      {isAnonymous ? (
        // R8: guests cannot check in — the account path, in the step's place.
        <>
          <CreateAccountPrompt message={t('guestPrompt')} linkLabel={t('createAccount')} linkClassName="min-h-11" />
          {cancelButton}
        </>
      ) : !user ? (
        <div className="flex flex-col gap-3 rounded-lg border border-lime-200 bg-white p-4">
          <p className="text-sm text-stone-700">{communityT(locale, 'signInPrompt')}</p>
          <Link
            href="/login"
            data-control="checkin-signin"
            className="flex min-h-11 items-center justify-center rounded-xl bg-[#4a5d23] px-4 text-sm font-semibold text-white hover:bg-[#3d4d1c] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2"
          >
            {communityT(locale, 'signIn')}
          </Link>
          {cancelButton}
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2" role="group" aria-labelledby={`checkin-hh-${occurrenceId}`}>
            <span id={`checkin-hh-${occurrenceId}`} className="flex items-center gap-2 text-sm font-medium text-stone-800">
              <Users className="h-4 w-4 text-[#4a5d23]" aria-hidden="true" />
              {t('householdLabel')}
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                data-control="hh-minus"
                onClick={() => {
                  // aria-disabled, not disabled: focus stays on the button at the limit.
                  if (householdSize <= HOUSEHOLD_MIN) return
                  setHouseholdSize((s) => Math.max(HOUSEHOLD_MIN, s - 1))
                }}
                aria-disabled={householdSize <= HOUSEHOLD_MIN || undefined}
                aria-label={t('householdDecrease')}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <output aria-live="polite" aria-labelledby={`checkin-hh-${occurrenceId}`} className="w-8 text-center text-xl font-bold tabular-nums text-stone-900">
                {householdSize}
              </output>
              <button
                type="button"
                data-control="hh-plus"
                onClick={() => {
                  // aria-disabled, not disabled: focus stays on the button at the limit.
                  if (householdSize >= HOUSEHOLD_MAX) return
                  setHouseholdSize((s) => Math.min(HOUSEHOLD_MAX, s + 1))
                }}
                aria-disabled={householdSize >= HOUSEHOLD_MAX || undefined}
                aria-label={t('householdIncrease')}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Only in the window (the server accepts anonymous from 30 min before start) and only
              without a tracked row (M2: a second, anonymous check-in on top of it is refused). */}
          {confirmsPresence && !hasTrackedRow && (
            <label data-control="anon" className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
                className="mt-0.5 h-6 w-6 shrink-0 rounded border-stone-400 accent-[#4a5d23]"
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-stone-800">{t('anonLabel')}</span>
                <span className="text-xs text-stone-700">{t('anonHint')}</span>
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
              {t(error)}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            {cancelButton}
            <button
              type="button"
              data-control="checkin-submit"
              onClick={submit}
              aria-disabled={submitting || undefined}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#4a5d23] px-4 text-sm font-semibold text-white hover:bg-[#3d4d1c] aria-disabled:opacity-60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{t('submitting')}</span>
                </>
              ) : (
                actionLabel
              )}
            </button>
          </div>
        </>
      )}
    </div>
  )
})
