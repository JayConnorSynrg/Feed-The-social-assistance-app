'use client'

// apps/web/src/components/layout/feed-shell.tsx
// The FEED app shell (approved shell variant B, docs/design/mobile/shell/): one floating card over
// the wheat-field background. Phones and tablets get a top bar whose ☰ opens a modal navigation
// drawer from the reading-start edge; from lg up the same list stays open as a labelled side menu.
// Every panel the viewer may open is listed by its full name in three groups. The page is a single
// route: panels switch through setActivePanel, hashes, PANEL_ALIASES and #panel?focus= links.

import React, { useState, createContext, useContext, useCallback, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  MessageSquare,
  Map,
  Newspaper,
  FolderOpen,
  Settings,
  Home,
  LogOut,
  Menu,
  X,
  Search,
  Compass,
  ShieldAlert,
} from 'lucide-react'
import { logEvent, logger } from '@/lib/logger'
import { parseHash, type FocusKind, type FocusTarget } from '@/lib/deep-link'
import { useAdminTier } from '@/hooks/use-admin-tier'
import { useProfileLocale } from '@/hooks/use-profile-locale'
import { dir, type Locale } from '@/lib/i18n'
import { shellT, type ShellMessages } from '@/lib/i18n-shell'
import { widthBucket, type DocumentsAccess } from '@/lib/panel-access'
import { resolveFeedSubtab, type FeedSubtab } from '@/components/feed/feed-subtab'
import { feedChromeT, type FeedChromeMessages } from '@/lib/i18n-feed-chrome'

type PanelType = 'chat' | 'map' | 'programs' | 'feed' | 'applications' | 'documents' | 'forms' | 'settings' | 'overview' | 'messages' | 'wizard' | 'petitions' | 'events' | 'businesses' | 'organizations'

/**
 * Cross-panel parameters. `focus` is a member deep-link target (`#<panel>?focus=<kind>:<uuid>`,
 * lib/deep-link.ts): the shell sets it once per followed link, and the panel that shows that kind
 * brings the item into view, logs nav.deeplink.resolve, and clears it.
 */
export type PanelParams = Record<string, unknown> & { focus?: FocusTarget }

interface ShellContextType {
  /** The panel on screen (a gated request is shown as Home — see effectivePanel). */
  activePanel: PanelType
  setActivePanel: (panel: PanelType) => void
  panelParams: PanelParams
  setPanelParams: React.Dispatch<React.SetStateAction<PanelParams>>
  /** Who may open the Documents panel (lib/panel-access.ts). Panels gate their own entry controls
   *  (e.g. Programs' Start application) on this rather than re-deriving it. */
  documentsAccess: DocumentsAccess
}

const ShellContext = createContext<ShellContextType>({
  activePanel: 'chat',
  setActivePanel: () => {},
  panelParams: {},
  setPanelParams: () => {},
  documentsAccess: 'pending',
})

export const useShellContext = () => useContext(ShellContext)
// Legacy export for backwards compatibility
export const usePanelContext = () => {
  const { activePanel, setActivePanel, panelParams, setPanelParams, documentsAccess } = useContext(ShellContext)
  return { activePanel, setActivePanel, panelParams, setPanelParams, documentsAccess }
}

// ============================================
// NAVIGATION CONFIG
// ============================================
type NavPanel = 'overview' | 'chat' | 'map' | 'programs' | 'feed' | 'documents' | 'wizard' | 'settings'
type NavItem = { panel: NavPanel; icon: React.ElementType; label: keyof ShellMessages }
type NavGroup = { label: keyof ShellMessages; items: NavItem[] }

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'groupFindHelp',
    items: [
      { panel: 'map', icon: Map, label: 'panelMap' },
      { panel: 'programs', icon: Search, label: 'panelPrograms' },
      { panel: 'wizard', icon: Compass, label: 'panelWizard' },
      { panel: 'chat', icon: MessageSquare, label: 'panelChat' },
    ],
  },
  { label: 'groupCommunity', items: [{ panel: 'feed', icon: Newspaper, label: 'panelFeed' }] },
  {
    label: 'groupYours',
    items: [
      { panel: 'overview', icon: Home, label: 'panelOverview' },
      { panel: 'documents', icon: FolderOpen, label: 'panelDocuments' },
      { panel: 'settings', icon: Settings, label: 'panelSettings' },
    ],
  },
]

/** The groups and items a viewer sees: the Documents panel only when access is 'allowed'
 *  (lib/panel-access.ts) — never while it is still pending. Empty groups are dropped. */
export function visibleNavGroups(access: DocumentsAccess): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => item.panel !== 'documents' || access === 'allowed'),
  })).filter((g) => g.items.length > 0)
}

/** The panel on screen for a requested panel: Documents (and its #forms / #applications aliases,
 *  which resolve to it before they get here) shows only when access is 'allowed'; otherwise Home. */
export function effectivePanel(requested: PanelType, access: DocumentsAccess): PanelType {
  return requested === 'documents' && access !== 'allowed' ? 'overview' : requested
}

const PANEL_LABEL_KEYS: Partial<Record<PanelType, keyof ShellMessages>> = Object.fromEntries(
  NAV_GROUPS.flatMap((g) => g.items.map((i) => [i.panel, i.label]))
)

/**
 * Accessible name for the panel content region: the active panel's name as the menu shows it.
 */
export function panelRegionLabel(panel: PanelType, locale: Locale = 'en'): string {
  const key = PANEL_LABEL_KEYS[panel]
  return key ? shellT(locale, key) : 'Panel'
}

type PanelSwitchSource = 'drawer' | 'side_menu' | 'deeplink'

/** One nav.panel.switch row: closed labels only (panel id, source, coarse width class). */
function logPanelSwitch(panel: PanelType, source: PanelSwitchSource) {
  if (typeof window === 'undefined') return
  logEvent('nav.panel.switch', { panel, source, width_bucket: widthBucket(window.innerWidth) })
}

// Panel aliases: these are deep-link inputs that resolve to a parent panel + subtab.
// They remain valid PanelType inputs to setActivePanel but never become the resolved
// activePanel value (the parent panel carries the resolved state).
const PANEL_ALIASES: Record<string, { panel: PanelType; subtab: string; params?: Record<string, unknown> }> = {
  forms: { panel: 'documents', subtab: 'applications' },
  messages: { panel: 'feed', subtab: 'messages' },
  applications: { panel: 'documents', subtab: 'applications' },
  petitions: { panel: 'feed', subtab: 'petitions' },
  events: { panel: 'feed', subtab: 'events' },
  businesses: { panel: 'feed', subtab: 'businesses' },
  organizations: { panel: 'feed', subtab: 'organizations' },
  // Deep-link that lands on the Businesses subtab with the submit form open.
  'add-business': { panel: 'feed', subtab: 'businesses', params: { businessSubmit: true } },
}

// ============================================
// NAVIGATION LIST (drawer and side menu share it)
// ============================================
interface AccountProps {
  isAuthenticated: boolean
  /** Auth is still settling: no account controls yet (they would flip from visitor to member). */
  authLoading: boolean
  userName?: string
  onSignOut?: () => void
}

function AccountBlock({ surface, locale, isAuthenticated, authLoading, userName, onSignOut }: AccountProps & { surface: 'dr' | 'side'; locale: Locale }) {
  const router = useRouter()
  if (authLoading) return null
  if (!isAuthenticated) {
    return (
      <div className="grid grid-cols-2 gap-2 px-4 py-3">
        <a
          href="/signup"
          data-control={`b-${surface}-signup`}
          className="inline-flex h-12 items-center justify-center rounded-xl bg-[#4a5d23] px-3 text-sm font-semibold text-white hover:bg-[#3d4d1c]"
        >
          {shellT(locale, 'signUp')}
        </a>
        <a
          href="/login"
          data-control={`b-${surface}-signin`}
          className="inline-flex h-12 items-center justify-center rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 hover:bg-stone-50"
        >
          {shellT(locale, 'signIn')}
        </a>
      </div>
    )
  }
  return (
    <div className="border-t border-stone-200/70 px-2 py-2">
      <div className="flex items-center gap-3 px-2 py-2">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime-100 font-semibold text-[#4a5d23]">
          {userName?.charAt(0)?.toUpperCase() || '·'}
        </span>
        {userName && <bdi dir="auto" className="min-w-0 truncate text-sm font-semibold text-stone-800">{userName}</bdi>}
      </div>
      {onSignOut && (
        <button
          type="button"
          data-control={`b-${surface}-signout`}
          onClick={async () => {
            logger.info('auth.signout', { surface: surface === 'dr' ? 'drawer' : 'side_menu' })
            await onSignOut()
            router.push('/login')
          }}
          className="flex h-12 w-full items-center gap-3 rounded-xl px-2 text-start text-sm text-stone-700 hover:bg-stone-100"
        >
          <LogOut aria-hidden="true" className="h-5 w-5" />
          {shellT(locale, 'signOut')}
        </button>
      )}
    </div>
  )
}

/** The Community panel's sections, in the order the sub-tab row had them (feed-subtab.ts). */
const FEED_SECTIONS: ReadonlyArray<[FeedSubtab, keyof FeedChromeMessages]> = [
  ['feed', 'tabFeed'],
  ['events', 'tabEvents'],
  ['businesses', 'tabBusinesses'],
  ['organizations', 'tabOrganizations'],
  ['petitions', 'tabPetitions'],
  ['messages', 'tabMessages'],
]

function NavList({
  surface,
  locale,
  access,
  onNavigate,
  onSection,
}: {
  surface: 'dr' | 'side'
  locale: Locale
  access: DocumentsAccess
  onNavigate: (panel: NavPanel) => void
  /** Open one of the Community panel's six sections (approved feed variant C: they live here). */
  onSection: (section: FeedSubtab) => void
}) {
  const { activePanel, panelParams } = useShellContext()
  const activeSection = activePanel === 'feed' ? resolveFeedSubtab(panelParams?.subtab) : null
  const { tier } = useAdminTier()
  return (
    <div className="flex flex-col gap-1 px-2 py-2">
      {visibleNavGroups(access).map((group) => (
        <div key={group.label} role="group" aria-labelledby={`${surface}-${group.label}`} className="pb-1">
          <p id={`${surface}-${group.label}`} className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-stone-600">
            {shellT(locale, group.label)}
          </p>
          {group.items.map(({ panel, icon: Icon, label }) => {
            const isActive = activePanel === panel
            return (
              <React.Fragment key={panel}>
              <button
                type="button"
                data-control={`b-${surface}-${panel}`}
                data-testid={surface === 'side' ? `sidebar-${panel}` : undefined}
                // Community's own entry is never "current": the section entry under it (always one) is.
                aria-current={isActive && panel !== 'feed' ? 'page' : undefined}
                onClick={() => onNavigate(panel)}
                className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-start text-sm ${
                  isActive ? 'bg-lime-100 font-semibold text-[#3d4d1c]' : 'text-stone-800 hover:bg-stone-100'
                }`}
              >
                <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                <span className="min-w-0">{shellT(locale, label)}</span>
              </button>
              {panel === 'feed' && (
                <div role="group" aria-label={feedChromeT(locale, 'sectionsAria')} className="ms-6 flex flex-col border-s border-stone-200 ps-2">
                  {FEED_SECTIONS.map(([section, key]) => (
                    <button
                      key={section}
                      type="button"
                      data-control={`b-${surface}-section-${section}`}
                      aria-current={activeSection === section ? 'page' : undefined}
                      onClick={() => onSection(section)}
                      className={`flex min-h-11 w-full items-center rounded-lg px-3 py-1.5 text-start text-sm ${
                        activeSection === section ? 'font-semibold text-[#3d4d1c]' : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      {feedChromeT(locale, key)}
                    </button>
                  ))}
                </div>
              )}
              </React.Fragment>
            )
          })}
          {group.label === 'groupYours' && tier != null && (
            <Link
              href="/moderation"
              data-control={`b-${surface}-admin`}
              data-testid={surface === 'side' ? 'sidebar-admin' : undefined}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-start text-sm font-medium text-[#4a5d23] hover:bg-[#4a5d23]/10"
            >
              <ShieldAlert aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span className="min-w-0">{shellT(locale, 'admin')}</span>
            </Link>
          )}
        </div>
      ))}
    </div>
  )
}

function Logo({ locale, onHome }: { locale: Locale; onHome: () => void }) {
  return (
    <button
      type="button"
      data-control="b-logo"
      onClick={onHome}
      aria-label={`FEED — ${shellT(locale, 'panelOverview')}`}
      className="flex h-11 items-center gap-2 rounded-lg px-2"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/feed-logo.svg" alt="" className="h-8 w-8" />
      <span className="font-semibold text-stone-800">FEED</span>
    </button>
  )
}
/**
 * Which element scrolls the active view. The Community Feed sub-tab (posts list) scrolls with the
 * whole card: the region grows with its content (min-h-full) and the card scroller pads its end
 * (p-4 / lg:p-6), so the last post always clears the card's rounded bottom edge. Every other panel and
 * sub-tab keeps the fixed-height region (h-full) and owns its own inner scroll (chat, map, messages…).
 */
export function regionScrollsWithCard(panel: PanelType, subtab: unknown): boolean {
  return panel === 'feed' && resolveFeedSubtab(subtab) === 'feed'
}

// Valid panel names for URL hash routing (aliases included for deep-link init)
const VALID_PANELS: PanelType[] = ['overview', 'chat', 'map', 'programs', 'feed', 'applications', 'documents', 'forms', 'settings', 'messages', 'wizard', 'petitions', 'events']

// Resolve a panel key (the hash before any `?`) to a panel + optional subtab (+ optional deep-link
// params). Alias keys (forms, messages, events, businesses, organizations, add-business) map to
// their parent panel + subtab, and may carry params (e.g. add-business opens the submit form).
// Object.hasOwn, not `in`: `in` also matches inherited keys, so #toString resolved to a function.
function resolveHashToPanel(panelKey: string): { panel: PanelType; subtab?: string; params?: Record<string, unknown> } {
  if (Object.hasOwn(PANEL_ALIASES, panelKey)) {
    return PANEL_ALIASES[panelKey]
  }
  if (panelKey && VALID_PANELS.includes(panelKey as PanelType)) {
    return { panel: panelKey as PanelType }
  }
  return { panel: 'chat' }
}

/** Which focus kinds each panel (+ subtab) brings into view. A focus that lands anywhere else is
 *  ignored and logged as invalid, so every followed link writes one nav.deeplink.resolve row. */
export const FOCUS_CONSUMERS: ReadonlyArray<{ panel: PanelType; subtab?: string; kinds: readonly FocusKind[] }> = [
  { panel: 'feed', subtab: 'events', kinds: ['event'] },
  { panel: 'map', kinds: ['resource', 'organization', 'business', 'safety_alert'] },
]

export interface HashLocation {
  panel: PanelType
  subtab?: string
  params?: Record<string, unknown>
  /** The panel key before any `?` (what the URL is rewritten to once a focus is taken). */
  panelKey: string
  /** A focus the resolved panel shows — hand it to the panel. */
  focus?: FocusTarget
  /** The hash named a focus (valid or not) — strip it from the URL so a reload does not repeat it. */
  hadFocusParam: boolean
  /** The focus is malformed, of an unknown kind, or of a kind this panel does not show:
   *  the label set for its one nav.deeplink.resolve row. */
  invalid?: { kind: FocusKind | 'unknown' }
}

/** Pure: the shell's reading of a location hash (panel, subtab, alias params, focus). */
export function resolveHashLocation(hash: string): HashLocation {
  const { panelKey, focus, focusInvalid } = parseHash(hash)
  const resolved = resolveHashToPanel(panelKey)
  const base = { ...resolved, panelKey, hadFocusParam: Boolean(focus || focusInvalid) }
  if (focusInvalid) return { ...base, invalid: { kind: 'unknown' } }
  if (!focus) return base
  const shown = FOCUS_CONSUMERS.some(
    (c) => c.panel === resolved.panel && c.subtab === resolved.subtab && c.kinds.includes(focus.kind)
  )
  return shown ? { ...base, focus } : { ...base, invalid: { kind: focus.kind } }
}

/** Side effects of reading a focus hash: drop the query from the URL (in place — a reload then
 *  opens the panel without focusing again, and a re-click of the same link differs from the
 *  current URL, so it fires a hashchange again) and log an ignored focus once. */
export function settleFocusHash(loc: HashLocation) {
  if (!loc.hadFocusParam) return
  window.history.replaceState(window.history.state, '', `#${loc.panelKey}`)
  if (loc.invalid) {
    // panel label: the subtab when there is one (events), else the panel — a closed set, never
    // the raw hash text.
    logEvent('nav.deeplink.resolve', { kind: loc.invalid.kind, outcome: 'invalid', panel: loc.subtab ?? loc.panel })
  }
}

// ---- panelParams merges (pure; the effects and setActivePanel below call them) --------------------

/** First read of the hash on mount. subtab is a pure function of the resolved hash — set when the
 *  hash resolves one (alias hashes), cleared otherwise so a direct #feed load shows the base feed
 *  rather than a stale subtab. Alias params (e.g. #add-business → businessSubmit) are merged through.
 *  A focus is merged only when present, so a second run of the mount effect (the hash is already
 *  stripped) keeps it. */
export function paramsOnInit(prev: PanelParams, loc: HashLocation): PanelParams {
  return { ...prev, subtab: loc.subtab, ...(loc.params ?? {}), ...(loc.focus ? { focus: loc.focus } : {}) }
}

/** A hashchange (Back / Forward, or a link clicked into an open tab — a re-click of a focus link in
 *  the reused preview tab included). subtab tracks the hash; the add-business flag is cleared first
 *  so a Back to a base hash cannot leave it set, and the alias params spread after it so
 *  #add-business still opens the form. focus tracks the hash the same way: a focus link sets it,
 *  any other hash clears a focus no panel has taken yet. */
export function paramsOnHashChange(prev: PanelParams, loc: HashLocation): PanelParams {
  return { ...prev, subtab: loc.subtab, businessSubmit: undefined, ...(loc.params ?? {}), focus: loc.focus }
}

/** An in-app switch to an alias (a subtab button): keeps other params (e.g. openConversationId),
 *  layers the alias's own params, and drops any unconsumed focus — it belonged to the link that
 *  opened the page, not to this click. */
export function paramsOnAliasSwitch(
  prev: PanelParams,
  alias: { subtab: string; params?: Record<string, unknown> },
): PanelParams {
  return { ...prev, subtab: alias.subtab, focus: undefined, ...(alias.params ?? {}) }
}

/** An in-app switch to a base panel: no subtab, no add-business flag, no unconsumed focus; other
 *  params (openConversationId, formsTarget, …) are kept. */
export function paramsOnBaseSwitch(prev: PanelParams): PanelParams {
  return { ...prev, subtab: undefined, businessSubmit: undefined, focus: undefined }
}

// ============================================
// MAIN SHELL COMPONENT
// ============================================
interface FeedShellProps {
  children: React.ReactNode
  isAuthenticated?: boolean
  /** True when the session is anonymous (guest) — shows a persistent browse-as-guest banner. */
  isAnonymous?: boolean
  /** Auth is still settling (page.tsx loading state): account controls wait for it. */
  authLoading?: boolean
  /** Who may open the Documents panel, derived by the page from auth on every render. */
  documentsAccess?: DocumentsAccess
  userName?: string
  backgroundImage?: string
  onSignOut?: () => void
}

export function FeedShell({
  children,
  isAuthenticated = false,
  isAnonymous = false,
  authLoading = false,
  documentsAccess = 'pending',
  userName,
  backgroundImage = '/images/wheat-field-bg.jpg',
  onSignOut,
}: FeedShellProps) {
  const locale = useProfileLocale()
  const [panelParams, setPanelParams] = useState<PanelParams>({})
  const [drawerOpen, setDrawerOpen] = useState(false)
  const drawerRef = useRef<HTMLDialogElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  // The control that opened the drawer (☰ or the avatar): focus returns to it on close.
  const drawerOpenerRef = useRef<HTMLElement | null>(null)

  // The panel the viewer asked for (hash, alias, menu, cross-panel intent). What is shown is
  // effectivePanel(requested, documentsAccess), recomputed on every render from auth state.
  const [requestedPanel, setActivePanelState] = useState<PanelType>('chat')
  const activePanel = effectivePanel(requestedPanel, documentsAccess)
  const documentsHeld = requestedPanel === 'documents' && documentsAccess === 'pending'
  // What the top bar and region name: the requested Documents panel while its access is pending
  // (the skeleton stands in for it), otherwise the panel on screen.
  const shownPanel: PanelType = documentsHeld ? 'documents' : activePanel
  // A followed hash link (page load, Back / Forward) writes its nav.panel.switch row once the panel
  // it lands on is known — after Documents access settles — so a refused #documents logs Home.
  const [deeplinkLogDue, setDeeplinkLogDue] = useState(false)

  // Initialize from hash on mount — resolve aliases so #forms boots into
  // documents panel with subtab='forms'. Reads window.location (browser API,
  // unavailable during SSR), so setState in effect is the correct idiom here.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const resolved = resolveHashLocation(window.location.hash)
    // Initializing panel state from window.location.hash — browser API only
    // available after mount, so setState in effect is the correct idiom here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActivePanelState(resolved.panel)
    setPanelParams((prev) => paramsOnInit(prev, resolved))
    settleFocusHash(resolved)
    if (resolved.panelKey) setDeeplinkLogDue(true)
  }, [])

  // A Documents request the viewer may not open lands on Home: once access is known to be denied,
  // the address bar says so too (in place, so Back does not return to the refused link).
  // The request is then Home, so a later #documents / #forms link is a new request and is refused
  // the same way.
  useEffect(() => {
    if (requestedPanel !== 'documents' || documentsAccess !== 'denied') return
    window.history.replaceState(window.history.state, '', '#overview')
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActivePanelState('overview')
  }, [requestedPanel, documentsAccess])

  useEffect(() => {
    if (!deeplinkLogDue || documentsHeld) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDeeplinkLogDue(false)
    logPanelSwitch(activePanel, 'deeplink')
  }, [deeplinkLogDue, documentsHeld, activePanel])

  // Alias-aware setActivePanel.
  // - If called with 'forms' or 'messages', resolves to parent panel + sets
  //   panelParams.subtab. Merges into existing panelParams so callers that
  //   pre-set openConversationId (or other params) are not overwritten.
  // - For non-alias panels, sets activePanel directly and pushes hash.
  const setActivePanel = useCallback((panel: PanelType) => {
    if (Object.hasOwn(PANEL_ALIASES, panel)) {
      const alias = PANEL_ALIASES[panel]
      logEvent('nav.alias.resolve', { panel: alias.panel, subtab: alias.subtab })
      setActivePanelState(alias.panel)
      setPanelParams((prev) => paramsOnAliasSwitch(prev, alias))
      if (typeof window !== 'undefined') {
        const newHash = `#${panel}`
        if (window.location.hash !== newHash) {
          window.history.pushState(null, '', newHash)
        }
      }
    } else {
      setActivePanelState(panel)
      setPanelParams(paramsOnBaseSwitch)
      if (typeof window !== 'undefined') {
        const newHash = `#${panel}`
        if (window.location.hash !== newHash) {
          window.history.pushState(null, '', newHash)
        }
      }
    }
  }, [])

  // Listen for browser back/forward (hashchange event).
  // Alias hashes resolve to parent panel + subtab.
  useEffect(() => {
    const handleHashChange = () => {
      const resolved = resolveHashLocation(window.location.hash)
      setActivePanelState(resolved.panel)
      setPanelParams((prev) => paramsOnHashChange(prev, resolved))
      settleFocusHash(resolved)
      setDeeplinkLogDue(true)
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const openDrawer = (e: React.MouseEvent<HTMLElement>) => {
    const dialog = drawerRef.current
    if (!dialog || dialog.open) return
    drawerOpenerRef.current = e.currentTarget
    dialog.showModal()
    setDrawerOpen(true)
    logEvent('nav.drawer.open', { width_bucket: widthBucket(window.innerWidth) })
  }
  const closeDrawer = () => drawerRef.current?.close()
  // Tab and Shift+Tab wrap inside the open drawer (showModal() alone lets focus leave for the
  // browser's own controls).
  const keepFocusInDrawer = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== 'Tab') return
    const focusables = [...e.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
    if (focusables.length === 0) return
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }
  // The dialog's close event (×, scrim, Escape, a destination) — focus goes back to the control
  // that opened it (☰ or the avatar), or ☰ if that control is gone.
  const onDrawerClosed = () => {
    setDrawerOpen(false)
    const opener = drawerOpenerRef.current
    drawerOpenerRef.current = null
    ;(opener?.isConnected ? opener : menuButtonRef.current)?.focus()
  }
  const navigateFrom = (source: 'drawer' | 'side_menu') => (panel: NavPanel) => {
    setActivePanel(panel)
    logPanelSwitch(panel, source)
    if (source === 'drawer') closeDrawer()
  }
  // A section: Feed is the base panel (clears the sub-tab); the others are PANEL_ALIASES, so the
  // hash, Back / Forward and deep links stay one code path. One feed.section.open row per tap.
  const openSectionFrom = (source: 'drawer' | 'side_menu') => (section: FeedSubtab) => {
    setActivePanel(section === 'feed' ? 'feed' : section)
    logEvent('feed.section.open', { section, source })
    if (source === 'drawer') closeDrawer()
  }

  // Memoize context value so consumers only re-render when relevant state changes.
  const shellValue = useMemo<ShellContextType>(() => ({
    activePanel,
    setActivePanel,
    panelParams,
    setPanelParams,
    documentsAccess,
  }), [activePanel, setActivePanel, panelParams, setPanelParams, documentsAccess])

  const growsWithCard = regionScrollsWithCard(activePanel, panelParams?.subtab)
  const mapFillsPhone = activePanel === 'map'
  const account: AccountProps = { isAuthenticated, authLoading, userName, onSignOut }
  const goHome = () => setActivePanel('overview')

  return (
    <ShellContext.Provider value={shellValue}>
      {/* Full-screen nature background */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${backgroundImage})` }}
      />

      {/* One card filling the dynamic viewport; safe-area insets are physical (the notch is). */}
      <div
        lang={locale}
        dir={dir(locale)}
        className="relative flex h-dvh flex-col pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))] lg:p-8"
      >
        <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 overflow-hidden rounded-2xl bg-white/95 shadow-2xl backdrop-blur-md lg:rounded-3xl">
          {/* Side menu — lg and up: the drawer's list, always open. */}
          <nav aria-label={shellT(locale, 'mainMenu')} className="hidden w-64 shrink-0 flex-col border-e border-stone-200/70 bg-white lg:flex">
            <div className="px-2 pt-3"><Logo locale={locale} onHome={goHome} /></div>
            {!isAuthenticated && <AccountBlock surface="side" locale={locale} {...account} />}
            <div className="min-h-0 flex-1 overflow-y-auto">
              <NavList surface="side" locale={locale} access={documentsAccess} onNavigate={navigateFrom('side_menu')} onSection={openSectionFrom('side_menu')} />
            </div>
            {isAuthenticated && <AccountBlock surface="side" locale={locale} {...account} />}
          </nav>

          <div className="flex min-w-0 flex-1 flex-col">
            {/* Top bar */}
            <header className="flex h-14 shrink-0 items-center gap-1 border-b border-stone-200/70 bg-white px-2 lg:h-16 lg:px-6 [@media(max-height:480px)]:h-12">
              <button
                ref={menuButtonRef}
                type="button"
                data-control="b-menu"
                aria-label={shellT(locale, 'openMenu')}
                aria-haspopup="dialog"
                aria-expanded={drawerOpen}
                onClick={openDrawer}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-stone-800 hover:bg-stone-100 lg:hidden"
              >
                <Menu aria-hidden="true" className="h-6 w-6" />
              </button>
              <p className="min-w-0 flex-1 truncate px-1 text-base font-semibold text-stone-800 lg:text-lg">
                {panelRegionLabel(shownPanel, locale)}
              </p>
              {shownPanel === 'overview' && (
                <button
                  type="button"
                  data-control="b-cta-map"
                  onClick={() => setActivePanel('map')}
                  className="hidden h-11 items-center gap-2 rounded-xl bg-[#4a5d23] px-4 text-sm font-semibold text-white hover:bg-[#3d4d1c] lg:inline-flex"
                >
                  <Map aria-hidden="true" className="h-5 w-5" />
                  {shellT(locale, 'findResources')}
                </button>
              )}
              {!authLoading && !isAuthenticated && (
                <a
                  href="/login"
                  data-control="b-top-signin"
                  className="inline-flex h-11 shrink-0 items-center rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 hover:bg-stone-50 lg:hidden"
                >
                  {shellT(locale, 'signIn')}
                </a>
              )}
              {!authLoading && isAuthenticated && (
                <button
                  type="button"
                  data-control="b-top-avatar"
                  aria-label={userName ? `${userName}, ${shellT(locale, 'accountMenu')}` : shellT(locale, 'accountMenu')}
                  aria-haspopup="dialog"
                  aria-expanded={drawerOpen}
                  onClick={openDrawer}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-100 font-semibold text-[#4a5d23] lg:hidden"
                >
                  <span aria-hidden="true">{userName?.charAt(0)?.toUpperCase() || '·'}</span>
                </button>
              )}
            </header>

            {/* Guest banner — persistent for anonymous sessions */}
            {isAnonymous && (
              <div
                className="flex flex-wrap items-center justify-between gap-x-2 border-b border-amber-200 bg-amber-50 px-4 text-sm"
                data-testid="guest-banner"
              >
                <span className="py-2 font-medium text-stone-700">{shellT(locale, 'guestBanner')}</span>
                <Link
                  href="/signup"
                  className="inline-flex min-h-11 shrink-0 items-center font-semibold text-lime-800 underline hover:text-lime-900"
                  data-control="b-guest-signup"
                  data-testid="guest-banner-signup-link"
                >
                  {shellT(locale, 'createAccount')}
                </Link>
              </div>
            )}

            {/* Interactive Content Panel — the only scroller. Phones: one card, no nested padding;
                the map takes the full width and height. lg: the panel sits in its own inner card. */}
            <div className={`min-h-0 flex-1 overflow-y-auto p-4 lg:p-6 ${mapFillsPhone ? 'max-lg:p-0' : ''}`}>
              {/* Named region for the active panel. It is also the host PanelErrorBoundary
                  moves focus to after a successful retry when the panel has no h1. */}
              <div
                role="region"
                aria-label={panelRegionLabel(shownPanel, locale)}
                className={`flex flex-col ${growsWithCard ? 'min-h-full' : 'h-full'} lg:rounded-2xl lg:border lg:border-stone-200/50 lg:bg-[#faf9f6] lg:p-6 lg:shadow-sm`}
              >
                {documentsHeld ? (
                  <div role="status" className="flex h-64 items-center justify-center">
                    <div aria-hidden="true" className="h-8 w-8 animate-pulse rounded-full bg-[#4a5d23]/20" />
                    <span className="sr-only">{shellT(locale, 'loading')}</span>
                  </div>
                ) : (
                  children
                )}
              </div>
            </div>

            {/* Home's pinned primary action, at the thumb (below lg; lg shows it in the top bar). */}
            {shownPanel === 'overview' && (
              <div className="shrink-0 border-t border-stone-200/70 bg-white p-2 lg:hidden [@media(max-height:480px)]:p-1">
                <button
                  type="button"
                  data-control="b-cta-map"
                  onClick={() => setActivePanel('map')}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#4a5d23] text-base font-semibold text-white hover:bg-[#3d4d1c] [@media(max-height:480px)]:h-11"
                >
                  <Map aria-hidden="true" className="h-5 w-5" />
                  {shellT(locale, 'findResources')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Navigation drawer — a modal dialog from the reading-start edge (below lg). showModal()
          makes the page behind inert, so focus stays inside; Escape closes it natively. */}
      <dialog
        ref={drawerRef}
        lang={locale}
        dir={dir(locale)}
        aria-label={shellT(locale, 'mainMenu')}
        onClose={onDrawerClosed}
        onKeyDown={keepFocusInDrawer}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-transparent"
      >
        {/* Always mounted: a closed dialog is display:none, and showModal() then focuses its first control. */}
        <>
            <div data-control="b-scrim" aria-hidden="true" onClick={closeDrawer} className="absolute inset-0 bg-stone-900/40" />
            {/* Unnamed: the dialog around it already carries the menu's name. */}
            <nav
              className="absolute inset-y-0 start-0 flex w-[min(20rem,calc(100vw-3rem))] flex-col overflow-y-auto bg-white pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-2xl"
            >
              <div className="flex items-center justify-between px-2 pt-2">
                <Logo locale={locale} onHome={() => navigateFrom('drawer')('overview')} />
                <button
                  type="button"
                  data-control="b-close"
                  aria-label={shellT(locale, 'closeMenu')}
                  onClick={closeDrawer}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-stone-700 hover:bg-stone-100"
                >
                  <X aria-hidden="true" className="h-6 w-6" />
                </button>
              </div>
              {/* Visitors meet Sign up / Sign in first; members find their account at the foot. */}
              {!isAuthenticated && <AccountBlock surface="dr" locale={locale} {...account} />}
              <NavList surface="dr" locale={locale} access={documentsAccess} onNavigate={navigateFrom('drawer')} onSection={openSectionFrom('drawer')} />
              {isAuthenticated && <div className="mt-auto"><AccountBlock surface="dr" locale={locale} {...account} /></div>}
            </nav>
        </>
      </dialog>
    </ShellContext.Provider>
  )
}

// ============================================
// CONTENT PANEL WRAPPER
// ============================================
interface ContentPanelProps {
  children: React.ReactNode
  title?: string
  subtitle?: string
}

export function ContentPanel({ children, title, subtitle }: ContentPanelProps) {
  return (
    <div className="h-full flex flex-col">
      {(title || subtitle) && (
        <div className="mb-6">
          {title && <h1 className="text-2xl font-bold text-stone-800">{title}</h1>}
          {subtitle && <p className="text-stone-500 mt-1">{subtitle}</p>}
        </div>
      )}
      <div className="flex-1">{children}</div>
    </div>
  )
}

// Re-export context for use in content panels
export { ShellContext as PanelContext }
