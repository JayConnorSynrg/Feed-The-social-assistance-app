'use client'

/**
 * PetitionsPanel — Community Petitions
 *
 * Lists approved petitions as variant D tiles (docs/design/mobile/sections): a search field that
 * expands to the cause-category chips, a persistent result count, the All / Signed tablist, and
 * one tile per petition — its category, title, a large signature count and the progress bar, the
 * always-visible action bar (Sign, or Withdraw once signed, and Details), and the summary, the
 * signing-as line and the retention notice expanding in place. One tile is open at a time. Search
 * and chips filter the loaded rows on the client, inside the chosen All / Signed view.
 *
 * The data comes from FeedPanel's one usePetitions() (passed in as `data`), so the feed's petition
 * cards and this section share one fetch and one signed / count state.
 *
 * UI copy rule: NEVER "legally binding" / "legal contract".
 * Petitions are First-Amendment community advocacy only.
 *
 * Every string is read from lib/i18n-feed-petitions.ts / lib/i18n-community-sections.ts in the
 * member's language (useProfileLocale); the panel root carries that language and its direction. A
 * petition's title and summary and the member's own name are shown as written (dir="auto", no page
 * language).
 */

import React, { useState, useCallback, useEffect, useId, useMemo, useRef } from 'react'
import { ScrollText, CheckCircle2, Loader2, AlertCircle, X, ChevronDown, Lock } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import type { PetitionWithMeta, PetitionsState } from '@/hooks/use-petitions'
import { CreateAccountPrompt } from '@/components/guest/create-account-prompt'
import { logEvent } from '@/lib/logger'
import { useProfileLocale } from '@/hooks/use-profile-locale'
import { dir, type Locale } from '@/lib/i18n'
import { formatMessage, splitMessage } from '@/lib/format-message'
import { formatCount, formatPercent } from '@/lib/i18n-intl'
import { feedChromeT } from '@/lib/i18n-feed-chrome'
import {
  PETITION_CATEGORIES,
  isPetitionCategory,
  petitionCategoryLabel,
  petitionErrorText,
  petitionsT,
  signatureCountMessage,
  petitionActionName,
} from '@/lib/i18n-feed-petitions'
import { communityT } from '@/lib/i18n-community-sections'
import { nextTabIndex } from '@/components/feed/feed-chrome'
import { SectionSearch } from '@/components/community/section-search'
import { CategoryChips, chipOptions } from '@/components/community/category-chips'
import { headerTapToggles, TileActionBar, TileDetailsButton } from '@/components/community/tile'
import { useDirectorySection, type DirectoryExpandSource } from '@/components/community/use-directory-section'

// ─────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────

function categoryColor(cat: string | null): string {
  const map: Record<string, string> = {
    land_rights:    'bg-lime-100 text-lime-800',
    infrastructure: 'bg-sky-100 text-sky-800',
    housing:        'bg-amber-100 text-amber-800',
    food_access:    'bg-orange-100 text-orange-800',
    healthcare:     'bg-rose-100 text-rose-800',
    education:      'bg-indigo-100 text-indigo-800',
    environment:    'bg-green-100 text-green-800',
    civil_rights:   'bg-purple-100 text-purple-800',
  }
  return map[cat ?? ''] ?? 'bg-stone-100 text-stone-700'
}

function progressPercent(count: number, target: number): number {
  if (target <= 0) return 0
  return Math.min(100, Math.round((count / target) * 100))
}

/** A petition as the shared section filter reads it: title and summary are what search matches. */
type PetitionRow = PetitionWithMeta & { name: string; description: string | null; city: null; state: null }
const toRow = (p: PetitionWithMeta): PetitionRow => ({ ...p, name: p.title, description: p.summary, city: null, state: null })
const causeOf = (p: PetitionRow): string | null => p.cause_category

const FOCUS_RING = 'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2'

// ─────────────────────────────────────────────────────────
// PetitionTile
// ─────────────────────────────────────────────────────────

interface PetitionTileProps {
  petition: PetitionWithMeta
  /** A signed-in member with a real account (a guest or a logged-out visitor gets the prompt above the list). */
  canSign: boolean
  signerDisplayName: string | undefined
  onSign: (id: string) => void
  onWithdraw: (id: string) => void
  /** A sign / withdraw call for this petition is in flight. */
  isSigning: boolean
  /** A failure code from usePetitions (never a sentence). */
  signError: string | null
  expanded: boolean
  onExpandedChange: (expanded: boolean, source: DirectoryExpandSource) => void
  locale: Locale
}

/** How long the shared Sign / Withdraw button ignores taps after it flips (a double-tap interval). */
const ACTION_SETTLE_MS = 600

function PetitionTile({
  petition,
  canSign,
  signerDisplayName,
  onSign,
  onWithdraw,
  isSigning,
  signError,
  expanded,
  onExpandedChange,
  locale,
}: PetitionTileProps) {
  const regionId = useId()
  const titleId = useId()
  const detailsRef = useRef<HTMLButtonElement>(null)
  const pct = progressPercent(petition.signatureCount, petition.target_signatures)
  const hasTarget = petition.target_signatures > 0
  // "12 of 100 signatures" in the member's plural form; the count keeps its own bold element.
  const [beforeCount, afterCount] = splitMessage(
    formatMessage(signatureCountMessage(petition.signatureCount, petition.target_signatures, locale), {
      target: formatCount(petition.target_signatures, locale),
    }),
    'count'
  )
  const [beforeName, afterName] = splitMessage(petitionsT(locale, 'signingAs'), 'name')
  // The bar's main action. One <button> serves Sign and Withdraw, so after a sign (or a withdraw,
  // or a reverted failure) focus stays on the same element instead of dropping to the page body.
  const action: 'sign' | 'withdraw' | null = !canSign ? null : !petition.hasSigned ? 'sign' : petition.isLocked ? null : 'withdraw'
  const toggle = (source: DirectoryExpandSource) => onExpandedChange(!expanded, source)
  // Sign and Withdraw share the focused button, so a double tap whose first tap settles fast would
  // sign and then withdraw. After the action flips, the button ignores taps for a short window.
  const [seenAction, setSeenAction] = useState(action)
  const [settling, setSettling] = useState(false)
  if (seenAction !== action) {
    setSeenAction(action)
    if (seenAction && action) setSettling(true)
  }
  useEffect(() => {
    if (!settling) return
    const t = setTimeout(() => setSettling(false), ACTION_SETTLE_MS)
    return () => clearTimeout(t)
  }, [settling])
  const actionBlocked = isSigning || settling

  return (
    <article
      data-testid={`petition-card-${petition.id}`}
      aria-labelledby={titleId}
      className={`flex flex-col overflow-hidden rounded-2xl border bg-white/95 shadow-sm ${
        // Open: a lime-700 ring, and a thicker border in Windows forced-colors (shadows are dropped).
        expanded ? 'ring-2 ring-lime-700 forced-colors:border-[3px]' : 'border-stone-200'
      }`}
    >
      <div
        data-tile-header=""
        className="flex flex-col gap-2 p-4"
        onClick={(e) => {
          if (!headerTapToggles(e)) return
          toggle('header')
          detailsRef.current?.focus()
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {/* A category FEED has no label for is shown as stored, which is English. */}
          <span
            lang={isPetitionCategory(petition.cause_category) ? undefined : 'en'}
            className={`text-xs font-semibold px-2 py-0.5 rounded-full forced-colors:border ${categoryColor(petition.cause_category)}`}
          >
            {petitionCategoryLabel(petition.cause_category, locale)}
          </span>
        </div>
        <h3 id={titleId} className="text-base font-semibold text-stone-900 leading-snug" lang="" dir="auto">
          {petition.title}
        </h3>

        {/* The large count (the sentence below says it in words, so this is not read twice). */}
        <p aria-hidden="true" className="text-3xl font-bold leading-none text-stone-900 tabular-nums">
          {formatCount(petition.signatureCount, locale)}
          {hasTarget && <span className="text-base font-medium text-stone-600"> / {formatCount(petition.target_signatures, locale)}</span>}
        </p>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-stone-600">
            <span>
              {beforeCount}
              <span className="font-semibold text-stone-900">{formatCount(petition.signatureCount, locale)}</span>
              {afterCount}
            </span>
            {hasTarget && <span className="font-medium">{formatPercent(pct, locale)}</span>}
          </div>
          {hasTarget && (
            <div className="w-full bg-stone-200 rounded-full h-1.5 forced-colors:border" role="progressbar" aria-label={petitionsT(locale, 'progressLabel')} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="bg-lime-600 h-1.5 rounded-full transition-all duration-500 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
            </div>
          )}
        </div>

        {petition.hasSigned && (
          <p className="flex items-center gap-2 text-sm font-medium text-lime-800">
            <CheckCircle2 className="w-4 h-4 text-lime-700 flex-shrink-0" aria-hidden="true" />
            <span>{petitionsT(locale, 'signed')}</span>
          </p>
        )}
        {petition.hasSigned && petition.isLocked && (
          <p className="flex items-center gap-1.5 text-xs text-stone-600">
            <Lock className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
            {petitionsT(locale, 'signaturesFinal')}
          </p>
        )}
      </div>

      {/* What a signature records, always visible next to Sign (never behind Details): the sign
          route stores this as the text shown to and agreed to by the signer. */}
      {action === 'sign' && (
        <div data-testid={`sign-disclosure-${petition.id}`} className="flex flex-col gap-1 px-4 pb-2">
          {signerDisplayName && (
            <p className="text-xs text-stone-600">
              {beforeName}
              <span lang="" dir="auto" className="font-medium text-stone-700">{signerDisplayName}</span>
              {afterName}
            </p>
          )}
          <p className="text-xs text-stone-600 leading-snug">{petitionsT(locale, 'retentionNotice')}</p>
        </div>
      )}

      <TileActionBar>
        {action && (
          <button
            key="petition-action"
            type="button"
            data-control={action}
            data-testid={`${action}-${petition.id}`}
            aria-label={petitionActionName(locale, action, petition.title)}
            // aria-disabled, not disabled: a disabled button drops the focus it holds to the page body.
            aria-disabled={actionBlocked || undefined}
            onClick={() => {
              if (actionBlocked) return
              if (action === 'sign') onSign(petition.id)
              else onWithdraw(petition.id)
            }}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-center text-sm font-semibold leading-snug aria-disabled:opacity-60 ${FOCUS_RING} ${
              action === 'sign'
                ? 'bg-lime-700 text-white hover:bg-lime-800 forced-colors:border'
                : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 hover:text-red-700'
            }`}
          >
            {isSigning ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : action === 'sign' ? (
              <ScrollText className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <X className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            {petitionsT(locale, action)}
          </button>
        )}
        <TileDetailsButton
          ref={detailsRef}
          expanded={expanded}
          controls={regionId}
          label={communityT(locale, expanded ? 'hideDetails' : 'details')}
          itemName={petition.title}
          onToggle={() => toggle('details')}
          wide={!action}
        />
      </TileActionBar>

      {signError && (
        <div role="alert" className="mx-2 mb-2 flex items-start gap-1.5 text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg p-2">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" aria-hidden="true" />
          <span>{petitionErrorText(signError, locale)}</span>
        </div>
      )}

      <div id={regionId} hidden={!expanded} className="flex flex-col gap-2 border-t border-stone-200 px-4 py-3">
        {petition.summary && (
          <p className="text-sm text-stone-700 leading-relaxed" lang="" dir="auto">
            {petition.summary}
          </p>
        )}
      </div>
    </article>
  )
}

// ─────────────────────────────────────────────────────────
// PetitionsPanel
// ─────────────────────────────────────────────────────────

export function PetitionsPanel({ data }: { data: PetitionsState }) {
  const { profile, isAuthenticated, isAnonymous } = useAuth()
  const locale = useProfileLocale()
  const { petitions, loading, error, sign, withdraw, signingId, signError, refresh } = data
  const [faqOpen, setFaqOpen] = useState(false)
  const [activeSubtab, setActiveSubtab] = useState<'all' | 'signed'>('all')

  const signerDisplayName = profile?.full_name || undefined
  const canSign = isAuthenticated && !isAnonymous

  // Search and chips filter the rows of the chosen view (All / Signed).
  const viewRows = useMemo(
    () => (activeSubtab === 'signed' ? petitions.filter((p) => p.hasSigned) : petitions).map(toRow),
    [petitions, activeSubtab]
  )
  const d = useDirectorySection('petitions', viewRows, causeOf)
  const chips = chipOptions(PETITION_CATEGORIES, petitions.map((p) => p.cause_category ?? '')).map((v) => ({
    value: v,
    label: petitionCategoryLabel(v, locale),
  }))
  const countText = d.filtering ? formatMessage(communityT(locale, 'petitionCount'), { n: d.settledCount, total: viewRows.length }) : ''

  const handleSubtabSwitch = useCallback((subtab: 'all' | 'signed') => {
    setActiveSubtab(subtab)
    logEvent('nav.subtab.switch', { panel: 'petitions', subtab })
  }, [])

  // ARIA roving tabindex keyboard handler for petitions subtab list
  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
      const tabs: Array<'all' | 'signed'> = ['all', 'signed']
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSubtabSwitch(tabs[currentIdx]); return }
      // ArrowRight / ArrowLeft follow the reading direction (Arabic: ArrowLeft is forward); Home / End jump.
      const next = nextTabIndex(e.key, currentIdx, tabs.length, locale)
      if (next === null) return
      e.preventDefault()
      const tabEls = (e.currentTarget.closest('[role="tablist"]') as HTMLElement | null)?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      tabEls?.[next]?.focus()
      handleSubtabSwitch(tabs[next])
    },
    [handleSubtabSwitch, locale]
  )

  if (loading) {
    return (
      <div role="status" lang={locale} dir={dir(locale)} className="flex flex-col items-center justify-center h-48 gap-3">
        <Loader2 className="w-7 h-7 text-lime-700 animate-spin" aria-hidden="true" />
        <p className="text-sm text-stone-500">{petitionsT(locale, 'loading')}</p>
      </div>
    )
  }

  if (error) {
    return (
      <div lang={locale} dir={dir(locale)} className="flex flex-col items-center justify-center h-48 gap-3 p-6 text-center">
        <AlertCircle className="w-7 h-7 text-red-400" aria-hidden="true" />
        <p className="text-sm text-stone-700">{petitionErrorText(error, locale)}</p>
        <button
          type="button"
          onClick={refresh}
          className={`min-h-11 px-3 text-sm text-lime-700 underline underline-offset-2 ${FOCUS_RING}`}
        >
          {petitionsT(locale, 'tryAgain')}
        </button>
      </div>
    )
  }

  if (petitions.length === 0) {
    return (
      <div lang={locale} dir={dir(locale)} className="flex flex-col items-center justify-center h-48 gap-3 p-6 text-center">
        <ScrollText className="w-8 h-8 text-stone-300" aria-hidden="true" />
        <p className="text-sm text-stone-500 font-medium">{petitionsT(locale, 'emptyTitle')}</p>
        <p className="text-xs text-stone-600">
          {petitionsT(locale, 'emptyBody')}
        </p>
      </div>
    )
  }

  const tabClass = (selected: boolean) =>
    `min-h-11 px-4 text-sm font-medium rounded-lg transition-colors ${FOCUS_RING} ${
      selected ? 'bg-lime-100 text-lime-800 forced-colors:underline forced-colors:decoration-2' : 'text-stone-600 hover:bg-stone-100'
    }`

  const list = (view: 'all' | 'signed') => {
    if (activeSubtab !== view) return null
    if (view === 'signed' && viewRows.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-32 gap-3 p-6 text-center">
          <CheckCircle2 className="w-7 h-7 text-stone-300" aria-hidden="true" />
          <p className="text-sm text-stone-500 font-medium">{petitionsT(locale, 'signedEmptyTitle')}</p>
          <p className="text-xs text-stone-600">
            {petitionsT(locale, 'signedEmptyBody')}
          </p>
        </div>
      )
    }
    if (d.shown.length === 0) {
      return (
        <p className="rounded-xl border border-dashed border-stone-300 py-10 text-center text-sm text-stone-600">
          {communityT(locale, 'noMatchPetitions')}
        </p>
      )
    }
    return (
      <ul className="grid gap-3 md:grid-cols-2">
        {d.shown.map((petition) => {
          const expanded = d.expandedId === petition.id
          return (
            <li key={petition.id} className={`flex flex-col ${expanded ? 'md:col-span-2' : ''}`}>
              <PetitionTile
                petition={petition}
                canSign={canSign}
                signerDisplayName={signerDisplayName}
                onSign={sign}
                onWithdraw={withdraw}
                isSigning={signingId === petition.id}
                signError={signingId === petition.id ? signError : null}
                expanded={expanded}
                onExpandedChange={(open, source) => d.onExpandedChange(open ? petition.id : null, source)}
                locale={locale}
              />
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div lang={locale} dir={dir(locale)} className="flex flex-col gap-4">
      {/* Panel header */}
      <div className="flex items-center gap-2 pb-1">
        <ScrollText className="w-5 h-5 text-lime-700 flex-shrink-0" aria-hidden="true" />
        <h2 className="text-lg font-bold text-stone-900">{petitionsT(locale, 'title')}</h2>
      </div>

      <SectionSearch
        inputId="petitions-search"
        label={communityT(locale, 'searchPetitions')}
        placeholder={communityT(locale, 'searchPlaceholder')}
        value={d.query}
        onChange={d.setQuery}
        onFocus={d.openChips}
      >
        {d.chipsOpen && chips.length > 0 && (
          <CategoryChips
            label={communityT(locale, 'category')}
            allLabel={communityT(locale, 'all')}
            options={chips}
            value={d.category}
            onChange={d.onCategoryChange}
            locale={locale}
          />
        )}
      </SectionSearch>
      {/* The count is announced once typing pauses; the visible copy is not read twice. */}
      <p role="status" aria-live="polite" className="sr-only" data-testid="petitions-result-count">
        {countText}
      </p>
      {countText && (
        <p aria-hidden="true" className="text-sm text-stone-700">
          {countText}
        </p>
      )}

      {/* Subtab list — ARIA tablist (W3C APG Tabs) */}
      <div
        role="tablist"
        aria-label={petitionsT(locale, 'tabsLabel')}
        className="flex gap-2 border-b border-stone-200 pb-3"
      >
        <button
          type="button"
          role="tab"
          id="petitions-tab-all"
          data-testid="petitions-tab-all"
          data-control="pet-tab"
          aria-selected={activeSubtab === 'all'}
          aria-controls="petitions-panel-all"
          tabIndex={activeSubtab === 'all' ? 0 : -1}
          onClick={() => handleSubtabSwitch('all')}
          onKeyDown={(e) => handleTabKeyDown(e, 0)}
          className={tabClass(activeSubtab === 'all')}
        >
          {petitionsT(locale, 'tabAll')}
        </button>
        <button
          type="button"
          role="tab"
          id="petitions-tab-signed"
          data-testid="petitions-tab-signed"
          data-control="pet-tab"
          aria-selected={activeSubtab === 'signed'}
          aria-controls="petitions-panel-signed"
          tabIndex={activeSubtab === 'signed' ? 0 : -1}
          onClick={() => handleSubtabSwitch('signed')}
          onKeyDown={(e) => handleTabKeyDown(e, 1)}
          className={tabClass(activeSubtab === 'signed')}
        >
          {petitionsT(locale, 'tabSigned')}
        </button>
      </div>

      {(!isAuthenticated || isAnonymous) && (
        <div className="mb-1">
          {isAnonymous ? (
            <CreateAccountPrompt message={petitionsT(locale, 'guestPrompt')} linkLabel={feedChromeT(locale, 'createAccount')} linkClassName="min-h-11" />
          ) : (
            <div className="flex flex-col items-start gap-2 text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-xl p-3">
              <p>{petitionsT(locale, 'signInPrompt')}</p>
              <a
                href="/login"
                data-control="signin-prompt"
                className={`inline-flex min-h-11 items-center rounded-lg bg-lime-700 px-4 text-sm font-medium text-white hover:bg-lime-800 ${FOCUS_RING}`}
              >
                {communityT(locale, 'signIn')}
              </a>
            </div>
          )}
        </div>
      )}

      {/* Tabpanel: All petitions */}
      <div id="petitions-panel-all" role="tabpanel" aria-labelledby="petitions-tab-all" hidden={activeSubtab !== 'all'}>
        {list('all')}
      </div>

      {/* Tabpanel: Signed petitions */}
      <div id="petitions-panel-signed" role="tabpanel" aria-labelledby="petitions-tab-signed" hidden={activeSubtab !== 'signed'}>
        {list('signed')}
      </div>

      {/* FAQ disclosure */}
      <div className="bg-stone-50 border border-stone-200 rounded-xl">
        <button
          type="button"
          onClick={() => setFaqOpen((v) => !v)}
          aria-expanded={faqOpen}
          aria-controls="petition-faq-content"
          data-testid="petition-faq-toggle"
          data-control="faq"
          className={`w-full min-h-11 flex items-center justify-between gap-2 px-3 py-2 text-start text-sm font-medium text-stone-700 rounded-xl ${FOCUS_RING} ${faqOpen ? 'forced-colors:underline' : ''}`}
        >
          {petitionsT(locale, 'faqToggle')}
          <ChevronDown
            className={`w-4 h-4 flex-shrink-0 transition-transform ${faqOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
        <div
          id="petition-faq-content"
          data-testid="petition-faq-content"
          hidden={!faqOpen}
          className="px-3 pb-3 text-xs text-stone-600 leading-relaxed space-y-2"
        >
          <p>{petitionsT(locale, 'faqPrivacy')}</p>
          <p>{petitionsT(locale, 'faqWithdraw')}</p>
          <p>{petitionsT(locale, 'faqVerified')}</p>
        </div>
      </div>
    </div>
  )
}
