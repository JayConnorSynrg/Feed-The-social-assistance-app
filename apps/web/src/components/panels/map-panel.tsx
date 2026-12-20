'use client'

// apps/web/src/components/panels/map-panel.tsx
// Resource Map panel - shows resources on an interactive Mapbox map
// Three-column layout: Resource List | Interactive Map | Resource Details
//
// Deep link: #map?focus=<kind>:<id> (an admin's "View on map", lib/member-url.ts) reaches this panel
// as panelParams.focus — a resource, organization, business or safety alert. Once per link the pin is
// read by id under the member predicate (lib/map-focus.ts), the camera flies to it at zoom 17 (above
// the cluster maxZoom) and is locked against a later GPS fix or profile geocode, and when the pin
// appears in its loaded layer its popup opens (a resource is also selected, as a click would). One
// nav.deeplink.resolve row records found / not_found / abandoned and the focus is cleared; a place
// that is not on the map gets a polite, translated status line.

import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import {
  Search,
  Filter,
  MapPin,
  Phone,
  Globe,
  Clock,
  Navigation,
  CheckCircle,
  List,
  ArrowLeft,
  LocateFixed,
  Map as MapIcon,
  Loader2,
  MessageCircle,
  ShoppingBasket,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { MapView, type MapViewHandle } from '@/components/map/map-view'
import { ResourceMarker, ClusterMarker, SnapRetailerMarker, BusinessMarker, OrgMarker, type ViewState, type Resource } from '@/components/map'
import { VolunteerMarker } from '@/components/map/volunteer-marker'
import { VolunteerResourceDetail } from '@/components/map/volunteer-resource-detail'
import { useCluster } from '@/hooks/use-cluster'
import { useViewportResources } from '@/hooks/use-viewport-resources'
import { useViewportBusinesses } from '@/hooks/use-viewport-businesses'
import { useViewportOrganizations } from '@/hooks/use-viewport-organizations'
import { dedupeResourcesForBusinesses } from '@/lib/business'
import { useResourceSearch, type SearchResourceRow } from '@/hooks/use-resource-search'
import { useSnapRetailers } from '@/hooks/use-snap-retailers'
import { useGeolocation, calculateDistance } from '@/hooks/use-geolocation'
import { useAuth } from '@/hooks/use-auth'
import { usePanelContext } from '@/components/layout/feed-shell'
import { useSavedResources } from '@/hooks/use-saved-resources'
import { VolunteerResourceFAB } from '@/components/volunteer/volunteer-resource-fab'
import { SafetyAlertMarker } from '@/components/map/safety-alert-marker'
import { StagingAlertPin } from '@/components/map'
import { HazardBubbleMenu } from '@/components/map/hazard-bubble-menu'
import { MarkerDetailHostContext, type MarkerDetailHost } from '@/components/map/marker-popup'
import { useSafetyAlerts } from '@/hooks/use-safety-alerts'
import { logger, logEvent } from '@/lib/logger'
import { createClient } from '@/lib/supabase/client'
import { useProfileLocale } from '@/hooks/use-profile-locale'
import { dir, type Locale } from '@/lib/i18n'
import { ClientAdminEditLink } from '@/components/admin/client-admin-edit-link'
import { mapMemberT } from '@/lib/i18n-map-member'
import { BottomSheet } from '@/components/ui/bottom-sheet'
import type { SheetSnap } from '@/lib/sheet-state'
import { parseHours, approxWeeklyHours, openStatus, mondayIndex, formatMinute, weekdayName, type DayHours } from '@/lib/resource-hours'
import { resourceCategoryLabel } from '@/lib/i18n-resource-categories'
import { useNearestResources } from '@/hooks/use-nearest-resources'
import {
  MAP_FOCUS_ZOOM,
  MapFocusSession,
  gpsCenterDecision,
  isFocusedPin,
  mapFocusSettler,
  profileCenterAllowed,
  readMapFocusPin,
  type MapFocusPin,
} from '@/lib/map-focus'
import { readShareLocationPref } from '@/lib/privacy-prefs'
import { getCategoryTailwind } from '@/lib/resource-categories'
import { buildSafeErrorContext } from '@/lib/ai/error-explainer'
import { isApproximateGeocode, buildTierHistogram } from '@/lib/geocode-accuracy'

/**
 * Coarsen a raw GPS accuracy (meters) into a privacy-safe bucket for telemetry.
 * Never emit the raw meters — a precise accuracy can narrow a user's location.
 */
function accuracyBucket(accuracy: number | null | undefined): 'lt100m' | 'lt1km' | 'gte1km' {
  if (typeof accuracy === 'number' && accuracy < 100) return 'lt100m'
  if (typeof accuracy === 'number' && accuracy < 1000) return 'lt1km'
  return 'gte1km'
}

// ============================================
// GEOCODE CACHE (localStorage + in-memory, keyed by "city, state")
// ============================================
// Below Tailwind's md breakpoint (48rem) the Map view is the full-panel map with a three-state bottom
// sheet (list, details); at md and up (landscape phones, tablets, desktop) the sheet is a start-side
// panel. The List view is the nearest-first list on its own at every width.
const PHONE_QUERY = '(max-width: 767.98px)'
const SHEET_STATE_KEY = { peek: 'sheetPeek', half: 'sheetHalf', full: 'sheetFull' } as const satisfies Record<SheetSnap, string>

function useIsPhone(): boolean {
  const [isPhone, setIsPhone] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(PHONE_QUERY).matches
  )
  useEffect(() => {
    const mq = window.matchMedia(PHONE_QUERY)
    const update = () => setIsPhone(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return isPhone
}

/** Coarse viewport-width class for map telemetry (a screen size, never map bounds). */
export function widthBucket(width: number): 'xs' | 'sm' | 'md' | 'lg' {
  if (width < 360) return 'xs'
  if (width < 430) return 'sm'
  if (width < 768) return 'md'
  return 'lg'
}

const GEOCODE_CACHE_KEY = 'feed:geocode-cache'
const GEOCODE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
const GEOCODE_TIMEOUT_MS = 5_000

interface GeocodeEntry {
  lng: number
  lat: number
  ts: number
}

function readGeocodeCache(): Record<string, GeocodeEntry> {
  try {
    const raw = localStorage.getItem(GEOCODE_CACHE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, GeocodeEntry>) : {}
  } catch {
    return {}
  }
}

function writeGeocodeCache(key: string, value: GeocodeEntry): void {
  try {
    const cache = readGeocodeCache()
    // Evict stale entries
    const now = Date.now()
    const fresh = Object.fromEntries(
      Object.entries(cache).filter(([, v]) => now - v.ts < GEOCODE_CACHE_TTL_MS)
    )
    fresh[key] = value
    localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify(fresh))
  } catch {
    // localStorage quota or SSR — ignore
  }
}

// Module-level in-memory cache so the same city isn't geocoded twice in one session
const memGeocodeCache = new Map<string, GeocodeEntry>()

// ============================================
// TYPES
// ============================================
interface MapResource extends Resource {
  zip_code?: string
  is_verified?: boolean
  distance?: string
}

// Format a kilometer distance into a human-readable imperial string.
function formatDistance(km: number): string {
  const mi = km * 0.621371
  return mi < 0.1 ? `${Math.round((mi * 5280) / 10) * 10} ft` : `${mi.toFixed(1)} mi`
}

// DEMO_RESOURCES removed - now using real Supabase data via useViewportResources

// Convert an exhaustive-search RPC row into the list/marker-facing MapResource
// shape. lat/lng are nullable on the RPC (ungeocoded resources are still
// returned) — mapped to NaN so the row still satisfies MapResource's numeric
// latitude/longitude fields; every consumer below explicitly excludes NaN
// coordinates from map placement, distance sort, and pan-to-select.
function searchRowToMapResource(row: SearchResourceRow): MapResource {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    address_line1: row.address_line1,
    city: row.city,
    state: row.state,
    zip_code: row.zip_code ?? undefined,
    phone: row.phone,
    website: row.website,
    hours_of_operation: null,
    latitude: row.lat ?? NaN,
    longitude: row.lng ?? NaN,
    is_volunteer_resource: false,
    geocode_accuracy: row.geocode_accuracy ?? null,
  }
}

// Category display helpers are now sourced from lib/resource-categories.ts (SSOT)

// ============================================
// RESOURCE LIST ITEM
// ============================================
interface ResourceListItemProps {
  resource: MapResource
  isSelected: boolean
  onClick: () => void
  locale: Locale
}

function ResourceListItem({ resource, isSelected, onClick, locale }: ResourceListItemProps) {
  const categoryColor = getCategoryTailwind(resource.category)
  const categoryLabel = resourceCategoryLabel(resource.category, locale)
  const status = openStatus(parseHours(resource.hours_of_operation), new Date())
  const addr = [resource.address_line1, resource.city].filter(Boolean).join(', ')

  return (
    <button
      type="button"
      onClick={onClick}
      data-resource-id={resource.id}
      data-control="list-row"
      className={`w-full min-h-11 text-start p-3 rounded-xl border transition-all ${
        isSelected ? 'border-primary bg-primary/5' : 'border-transparent hover:border-border hover:bg-muted/50'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-1">
        <h3 className="font-medium text-sm line-clamp-2 text-stone-900 min-w-0">
          {resource.name}
          {resource.is_verified && <CheckCircle className="inline w-3.5 h-3.5 ms-1 text-primary" />}
        </h3>
        {resource.distance && <span className="shrink-0 text-xs font-medium text-stone-700">{resource.distance}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-600">
        <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium ${categoryColor}`}>{categoryLabel}</span>
        {status && (
          <span data-testid="row-status" className={status === 'open' ? 'text-green-800 font-medium' : 'text-stone-700'}>
            {mapMemberT(locale, status === 'open' ? 'openNow' : 'closedNow')}
          </span>
        )}
        {addr && <span className="truncate min-w-0 max-w-full">{addr}</span>}
      </div>
    </button>
  )
}

// ============================================
// HOURS TABLE (seven days, today marked; omitted when the row has no readable schedule)
// ============================================
export function HoursTable({ hours, locale, now = new Date() }: { hours: unknown; locale: Locale; now?: Date }) {
  const week = parseHours(hours)
  if (!week) {
    // IMLS libraries carry only an annual total: a rough weekly figure, never a schedule or "Closed".
    const perWeek = approxWeeklyHours(hours)
    if (perWeek === null) return null
    return (
      <p data-testid="resource-hours-approx" className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-sm text-stone-800">
        <Clock className="w-4 h-4 shrink-0 text-stone-600" aria-hidden />
        {mapMemberT(locale, 'hoursPerWeek').replace('{n}', perWeek.toLocaleString(locale))}
      </p>
    )
  }
  const today = mondayIndex(now)
  const status = openStatus(week, now)
  const cell = (d: DayHours) =>
    d === null ? '—'
      : d === 'closed' ? mapMemberT(locale, 'closedDay')
      : d === 'all_day' ? mapMemberT(locale, 'allDay')
      : d.map(([o, c]) => `${formatMinute(o, locale)} – ${formatMinute(c, locale)}`).join(', ')
  return (
    <section data-testid="resource-hours" className="p-3 bg-muted/50 rounded-lg">
      <h3 className="flex items-center gap-2 text-sm font-medium text-stone-900 mb-2">
        <Clock className="w-4 h-4 text-stone-600" aria-hidden />
        {mapMemberT(locale, 'hours')}
        {status && (
          <span className={`ms-auto text-xs ${status === 'open' ? 'text-green-800' : 'text-stone-700'}`}>
            {mapMemberT(locale, status === 'open' ? 'openNow' : 'closedNow')}
          </span>
        )}
      </h3>
      <table className="w-full text-sm">
        <tbody>
          {week.map((d, i) => (
            <tr key={i} aria-current={i === today ? 'date' : undefined} className={i === today ? 'font-semibold text-stone-900' : 'text-stone-700'}>
              <th scope="row" className="py-0.5 pe-3 text-start font-[inherit]">
                {weekdayName(i, locale)}
                {i === today && <span className="ms-1 text-xs font-normal text-stone-600">({mapMemberT(locale, 'today')})</span>}
              </th>
              <td className="py-0.5 text-end">{cell(d)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

// ============================================
// RESOURCE DETAIL PANEL
// ============================================
interface ResourceDetailProps {
  resource: MapResource
  onClose: () => void
  onGetDirections: () => void
  onGetHelp: (resourceName: string) => void
  onSaveResource?: (resource: MapResource) => void
  isSaved?: boolean
  /** Language of the details and the admin-only "Edit in admin" link. */
  locale: Locale
}

export function ResourceDetail({ resource, onClose, onGetDirections, onGetHelp, onSaveResource, isSaved, locale }: ResourceDetailProps) {
  const categoryColor = getCategoryTailwind(resource.category)
  const categoryLabel = resourceCategoryLabel(resource.category, locale)
  const place = [resource.city, resource.state].filter(Boolean).join(', ')
  // Opening details (row or pin) moves focus to their heading, at the top of its scroll area; Back
  // returns it to the opener (closeDetails).
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const h = headingRef.current
    if (!h) return
    for (let el = h.parentElement; el; el = el.parentElement) {
      if (getComputedStyle(el).overflowY === 'auto') { el.scrollTop = 0; break }
    }
    h.focus({ preventScroll: true })
  }, [resource.id])

  return (
    <div className="flex flex-col gap-3" data-testid="resource-detail">
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onClose}
          aria-label={mapMemberT(locale, 'back')}
          data-control="detail-back"
          className="shrink-0 inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-muted"
        >
          <ArrowLeft className="w-5 h-5 rtl:rotate-180" />
        </button>
        <div className="min-w-0 pt-2">
          <h2 ref={headingRef} tabIndex={-1} data-control="detail-heading" className="font-semibold text-stone-900 break-words focus:outline-none">
            {resource.name}
            {resource.is_verified && <CheckCircle className="inline w-4 h-4 ms-1 text-primary" />}
          </h2>
          <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${categoryColor}`}>{categoryLabel}</span>
        </div>
      </div>

      {resource.description && <p className="text-sm text-stone-700">{resource.description}</p>}

      {(resource.address_line1 || place) && (
        <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
          <MapPin className="w-4 h-4 text-stone-600 mt-0.5 shrink-0" aria-hidden />
          <div className="min-w-0 text-sm">
            {resource.address_line1 && <p className="text-stone-800">{resource.address_line1}</p>}
            <p className="text-stone-600">{place} {resource.zip_code}</p>
            {resource.distance && <p className="text-stone-600">{resource.distance}</p>}
          </div>
        </div>
      )}

      <HoursTable hours={resource.hours_of_operation} locale={locale} />

      {resource.phone && (
        <a href={`tel:${resource.phone}`} className="flex min-h-11 items-center gap-3 p-3 bg-muted/50 rounded-lg text-sm text-stone-800 hover:text-primary">
          <Phone className="w-4 h-4 text-stone-600" aria-hidden />
          <span dir="ltr">{resource.phone}</span>
        </a>
      )}
      {resource.website && (
        <a href={resource.website} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-3 p-3 bg-muted/50 rounded-lg text-sm text-stone-800 hover:text-primary min-w-0">
          <Globe className="w-4 h-4 text-stone-600 shrink-0" aria-hidden />
          <span className="truncate" dir="ltr">{resource.website.replace(/^https?:\/\//, '')}</span>
        </a>
      )}

      <div className="grid gap-2 pt-1">
        <Button className="w-full min-h-11" onClick={onGetDirections} data-control="detail-directions">
          <Navigation className="w-4 h-4 me-2" />
          {mapMemberT(locale, 'directions')}
        </Button>
        <Button className="w-full min-h-11 bg-[#4a5d23] hover:bg-[#3a4a1a] text-white" onClick={() => onGetHelp(resource.name)} data-control="detail-gethelp">
          <MessageCircle className="w-4 h-4 me-2" />
          {mapMemberT(locale, 'getHelp')}
        </Button>
        <Button
          variant="outline"
          data-control="detail-save"
          className={`w-full min-h-11 ${isSaved ? 'bg-amber-50 border-amber-200 text-amber-800' : ''}`}
          onClick={() => onSaveResource?.(resource)}
          disabled={isSaved}
        >
          {mapMemberT(locale, isSaved ? 'saved' : 'save')}
        </Button>
        {/* Admins only (renders nothing for anyone else): this resource in the Manage tab's editor. */}
        <ClientAdminEditLink
          target={{ kind: 'resource', id: resource.id }}
          itemName={resource.name}
          source="map_detail"
          locale={locale}
          lang={locale}
          dir={dir(locale)}
        />
      </div>
    </div>
  )
}

// ============================================
// MAIN MAP PANEL
// ============================================
interface MapPanelProps {
  onNavigateToChat?: (resourceContext?: string) => void
}

export function MapPanel({ onNavigateToChat }: MapPanelProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedResource, setSelectedResource] = useState<MapResource | null>(null)
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map')
  const isPhone = useIsPhone()
  // What opened the details (list row or marker), so Back hands focus back to it.
  const detailsOpenerRef = useRef<{ source: 'marker' | 'list' | 'deeplink'; id: string } | null>(null)
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('peek')
  // A town/ZIP the viewer typed when location is off or denied (centre of the map and the list).
  const [chosenPlace, setChosenPlace] = useState<{ lng: number; lat: number; name: string } | null>(null)
  const [placeQuery, setPlaceQuery] = useState('')
  const [placeStatus, setPlaceStatus] = useState<'idle' | 'busy' | 'not_found'>('idle')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [showCategoryFilter, setShowCategoryFilter] = useState(false)
  // Distinct SNAP food-access layer visibility (public data, isolated snap_retailers table)
  const [showSnapLayer, setShowSnapLayer] = useState(true)
  const [viewState, setViewState] = useState<ViewState>({
    longitude: -98.5795, // Default: US center
    latitude: 39.8283,
    zoom: 4,
  })
  const [bounds, setBounds] = useState<{ west: number; south: number; east: number; north: number } | null>(null)
  // userHasMovedMap: set true ONLY when the user manually pans/zooms the map.
  // Profile-based auto-centering (Priority 1a/1b) is allowed until this is true.
  // Browser geolocation (Priority 2) uses a separate hasGeocentered flag so it
  // never pre-empts the profile center.
  const [userHasMovedMap, setUserHasMovedMap] = useState(false)
  const [hasGeocentered, setHasGeocentered] = useState(false)
  // hasProfileCentered: set true after Priority 1a/1b applies a profile-based center.
  // Allows the GPS effect (Priority 2) to override the profile center on first GPS fix,
  // while still blocking a second GPS application once geolocation has been applied.
  const [hasProfileCentered, setHasProfileCentered] = useState(false)
  // Business, organization, SNAP and safety-alert details open in the same sheet / side panel as
  // resource details (marker-popup.tsx MarkerDetailHostContext): one open key, one slot element.
  const [markerDetailKey, setMarkerDetailKey] = useState<string | null>(null)
  const markerDetailKeyRef = useRef<string | null>(null)
  const [detailSlot, setDetailSlot] = useState<HTMLElement | null>(null)
  const setMarkerDetail = useCallback((update: (current: string | null) => string | null) => {
    const next = update(markerDetailKeyRef.current)
    if (next === markerDetailKeyRef.current) return
    markerDetailKeyRef.current = next
    setMarkerDetailKey(next)
    if (next) {
      setSelectedResource(null)
      setSheetSnap((s) => (s === 'peek' ? 'half' : s))
    }
  }, [])
  const clearMarkerDetail = useCallback(() => setMarkerDetail(() => null), [setMarkerDetail])
  // Controls the VolunteerResourceFAB category-picker externally from the HazardBubbleMenu
  const [volunteerFabOpen, setVolunteerFabOpen] = useState(false)
  // Controls the HazardBubbleMenu externally (e.g. cross-panel Safety Warning nav)
  const [hazardMenuOpen, setHazardMenuOpen] = useState(false)

  // Imperative handle to the live Mapbox instance for programmatic flyTo calls.
  const mapViewRef = useRef<MapViewHandle>(null)

  // Shell panel navigation
  const { setActivePanel, setPanelParams, panelParams } = usePanelContext()

  // Route a resource-load error to the AI chat as a safe explain-request.
  // The user must click the affordance — we never auto-hijack to chat.
  const handleAskAssistantAboutMapError = useCallback((err: Error) => {
    // Classify the error kind so the mapper can pick the right friendly summary.
    let kind: 'network' | 'timeout' | 'server' | 'unknown' = 'unknown'
    if (err.name === 'AbortError' || err.message.toLowerCase().includes('timeout')) {
      kind = 'timeout'
    } else if (
      err.message.toLowerCase().includes('failed to fetch') ||
      err.message.toLowerCase().includes('networkerror') ||
      err.message.toLowerCase().includes('network')
    ) {
      kind = 'network'
    } else if (err.message.toLowerCase().includes('server') || err.message.toLowerCase().includes('500')) {
      kind = 'server'
    }
    // Build a SAFE error context — no raw err.message reaches the LLM.
    const ctx = buildSafeErrorContext({ source: 'map', kind })
    // Switch to chat and inject errorContext via panelParams (mirrors wizardContext pattern).
    setActivePanel('chat')
    setPanelParams((prev) => ({ ...prev, errorContext: ctx }))
  }, [setActivePanel, setPanelParams])

  // "Browse the map" without a place (see needsPlace); a followed #map?focus= link browses straight to its pin.
  const [browseMap, setBrowseMap] = useState(() => Boolean(panelParams?.focus))
  // One-shot: open hazard menu when panelParams.openSafetyReport is set (cross-panel nav)
  useEffect(() => {
    if (!panelParams?.openSafetyReport) return
    setBrowseMap(true)
    setHazardMenuOpen(true)
    setPanelParams((prev) => ({ ...prev, openSafetyReport: undefined }))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelParams?.openSafetyReport])

  // Saved resources
  const { saveResource, isResourceSavedByName } = useSavedResources()

  // Auth profile for location-based centering
  const { profile, loading: authLoading } = useAuth()

  // Real geolocation
  const { position, error: geoError, getCurrentPosition } = useGeolocation()
  // Timestamp of the device-GPS request, used to derive geo.fix.acquired duration.
  const geoRequestStartRef = useRef<number | null>(null)

  // Origin point for distance estimates: live GPS if available, else profile.
  // Deps use the exact property paths the React Compiler infers (non-optional)
  // so the compiler can preserve this memo without bailing out on the component.
  const userOrigin = useMemo<[number, number] | null>(() => {
    if (position?.coords) return [position.coords.longitude, position.coords.latitude]
    if (
      profile?.latitude != null &&
      profile?.longitude != null &&
      (profile.latitude !== 0 || profile.longitude !== 0)
    ) {
      return [profile.longitude, profile.latitude]
    }
    return null
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position?.coords?.longitude, position?.coords?.latitude, profile?.latitude, profile?.longitude])

  // Priority 1a: Use stored lat/lng from profile (instant, no network call).
  // Fires whenever profile lat/lng become available; respects manual pans only.
  // setState in effect is correct here: syncing Mapbox viewState from an external
  // data source (Supabase profile) that arrives asynchronously after first render.
  useEffect(() => {
    if (!profileCenterAllowed({ userHasMovedMap })) return
    if (!profile?.latitude || !profile?.longitude) return

    setViewState((prev) => ({
      ...prev,
      longitude: profile.longitude!,
      latitude: profile.latitude!,
      zoom: 11,
    }))
    // Profile center applied — mark so GPS effect knows a profile center was set,
    // but do NOT set userHasMovedMap so the GPS effect (Priority 2) can still
    // override this center with an accurate GPS fix.
    setHasProfileCentered(true)
  }, [profile?.latitude, profile?.longitude, userHasMovedMap])

  // Priority 1b: Geocode profile city/state via Mapbox — async, non-blocking, cached.
  // Only runs when profile has no stored lat/lng and user hasn't manually panned.
  // setState in effect is correct here: syncing Mapbox viewState from an external
  // geocoding service (Mapbox API + localStorage cache) whose result is unavailable
  // at render time.
  const geocodeAbortRef = useRef<AbortController | null>(null)
  useEffect(() => {
    if (!profileCenterAllowed({ userHasMovedMap })) return
    if (!profile?.location_city || !profile?.location_state) return
    if (profile?.latitude && profile?.longitude) return // lat/lng stored — Priority 1a handles it

    const city = `${profile.location_city}, ${profile.location_state}`
    const t0 = Date.now()

    // 1. In-memory cache hit — instant, no network
    const memHit = memGeocodeCache.get(city)
    if (memHit) {
      logger.info('map.geocode', { city, ms: 0, cached: 'memory' })
      setViewState((prev) => ({ ...prev, longitude: memHit.lng, latitude: memHit.lat, zoom: 11 }))
      setHasProfileCentered(true)
      return
    }

    // 2. localStorage cache hit — instant, no network
    const diskCache = readGeocodeCache()
    const diskHit = diskCache[city]
    if (diskHit && Date.now() - diskHit.ts < GEOCODE_CACHE_TTL_MS) {
      memGeocodeCache.set(city, diskHit)
      logger.info('map.geocode', { city, ms: 0, cached: 'localStorage' })
      setViewState((prev) => ({ ...prev, longitude: diskHit.lng, latitude: diskHit.lat, zoom: 11 }))
      setHasProfileCentered(true)
      return
    }

    // 3. Network call — async, 5s timeout, does NOT block map render
    geocodeAbortRef.current?.abort()
    const controller = new AbortController()
    geocodeAbortRef.current = controller
    const timeoutId = setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS)

    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
    const query = encodeURIComponent(city)
    fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json?access_token=${token}&limit=1`,
      { signal: controller.signal }
    )
      .then((r) => r.json())
      .then((data) => {
        clearTimeout(timeoutId)
        if (data.features?.[0]?.center) {
          const [lng, lat] = data.features[0].center as [number, number]
          const ms = Date.now() - t0
          const entry: GeocodeEntry = { lng, lat, ts: Date.now() }
          memGeocodeCache.set(city, entry)
          writeGeocodeCache(city, entry)
          logger.info('map.geocode', { city, ms, cached: false })
          setViewState((prev) => ({ ...prev, longitude: lng, latitude: lat, zoom: 11 }))
          setHasProfileCentered(true)
        }
      })
      .catch((err: unknown) => {
        clearTimeout(timeoutId)
        if (err instanceof DOMException && err.name === 'AbortError') return // timeout or unmount — expected
        logger.info('map.geocode', { city, ms: Date.now() - t0, cached: false, error: String(err) })
        // Fall through — browser geolocation (Priority 2) takes over
      })

    return () => {
      controller.abort()
      clearTimeout(timeoutId)
    }
  }, [profile?.location_city, profile?.location_state, profile?.latitude, profile?.longitude, userHasMovedMap])

  // Priority 2: Browser geolocation — fallback only when profile has no location.
  // Kicks off the GPS request once on mount, but ONLY when the user has explicitly
  // opted in via Settings → Privacy → Share Location. When off (the default, and
  // the absent/malformed-prefs case), NO device GPS is acquired: getCurrentPosition
  // is never called, so `position` stays null and the flyTo effect (below) and the
  // userOrigin memo's GPS branch are both transitively inert. Profile-based
  // centering (Priority 1a/1b) is unaffected and still runs. Panels unmount on
  // switch, so this mount-time read reflects the toggle on the next map open.
  useEffect(() => {
    if (!readShareLocationPref()) return
    geoRequestStartRef.current = Date.now()
    getCurrentPosition()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Apply browser-geo position via flyTo once GPS resolves.
  // Allows GPS to override a profile-based center (hasProfileCentered) so the
  // map navigates to the user's actual device location on first load.
  // Bails only when the user has manually panned AND a profile center is also set,
  // or when GPS has already been applied (hasGeocentered).
  // flyTo is used instead of setViewState so the Mapbox instance animates to the
  // position — setViewState only updates MapPanel's local state, not the live map.
  // (A deep-link focus sets both flags — FOCUS_CAMERA_LOCK — so a fix arriving after it is skipped.)
  useEffect(() => {
    const decision = gpsCenterDecision({ hasPosition: !!position, userHasMovedMap, hasProfileCentered, hasGeocentered })
    if (decision === 'blocked') {
      logger.info('map.geolocation.blocked', { reason: 'user_panned' })
      return
    }
    if (decision === 'skipped') {
      logger.info('map.geolocation.skipped', { reason: 'already_centered' })
      return
    }
    if (!position) return

    mapViewRef.current?.flyTo({
      center: [position.coords.longitude, position.coords.latitude],
      zoom: 12,
      duration: 1000,
    })
    // INV-G: coordinate-free telemetry — never log raw lat/lng. Emit a coarse
    // accuracy bucket + duration + source instead. geoRequestStartRef is set at
    // the mount effect immediately before the sole getCurrentPosition() call, so
    // it is guaranteed non-null on any path where `position` has resolved.
    logger.info('geo.fix.acquired', {
      accuracy_bucket: accuracyBucket(position.coords.accuracy),
      duration_ms: Date.now() - (geoRequestStartRef.current ?? Date.now()),
      source: 'browser_gps',
    })
    setHasGeocentered(true)
    // Do NOT set userHasMovedMap here — user hasn't touched the map.
  }, [position, userHasMovedMap, hasGeocentered, hasProfileCentered])

  // Emit a coordinate-free geo.fix.error when a device-GPS request fails
  // (permission denied, timeout, unsupported). Only the numeric error code is
  // logged — never coordinates or the raw message.
  useEffect(() => {
    if (!geoError) return
    logger.info('geo.fix.error', { error_code: geoError.code })
  }, [geoError])

  // Real Supabase resources query
  const { resources: realResources, loading: resourcesLoading, error: resourcesError } = useViewportResources({
    bounds,
    enabled: !!bounds && !authLoading,
  })

  // P4a business leaf layer — approved local businesses in the viewport (SECDEF reader).
  // Independent of the resource cluster pipeline; each result draws exactly one unclustered
  // leaf pin (CINV2). resources_in_bounds and the resource marker path are untouched.
  const { businesses: viewportBusinesses } = useViewportBusinesses({
    bounds,
    enabled: !!bounds && !authLoading,
  })

  // Org leaf layer — active, located, non-business orgs in the viewport (SECDEF reader). Independent
  // of the resource cluster pipeline and the business layer; each result draws exactly one unclustered
  // leaf pin. resources_in_bounds and businesses_in_bounds paths are untouched.
  const { organizations: viewportOrganizations } = useViewportOrganizations({
    bounds,
    enabled: !!bounds && !authLoading,
  })

  // Exhaustive server-side search — fires only when searchQuery is non-empty.
  // Not viewport-gated: returns every approved resource of every source
  // (including ungeocoded ones) that matches the query.
  const trimmedSearchQuery = searchQuery.trim()
  const isSearchActive = trimmedSearchQuery.length > 0
  const { results: searchResults, loading: searchLoading, error: searchError } = useResourceSearch({
    query: searchQuery,
    surface: 'map',
  })

  const searchMapResources: MapResource[] = useMemo(
    () => searchResults.map(searchRowToMapResource),
    [searchResults]
  )

  // Once per result set (not per render): map-pin precision tracking for the
  // search surface. Mirrors the viewport-surface log in use-viewport-resources.ts.
  useEffect(() => {
    if (!isSearchActive) return
    logger.info('map.pins.rendered', {
      event: 'map.pins.rendered',
      surface: 'search',
      total_pins: searchMapResources.length,
      approximate_pins: searchMapResources.filter((r) => isApproximateGeocode(r.geocode_accuracy)).length,
      tier_histogram: buildTierHistogram(searchMapResources),
    })
  }, [isSearchActive, searchMapResources])

  // SNAP food-access layer — national retailers from the isolated snap_retailers
  // table via the bounded snap_retailers_in_bounds RPC. Public data → no auth gate.
  // Kept fully separate from the resource path above; toggled via showSnapLayer.
  const { retailers: snapRetailers } = useSnapRetailers({
    bounds,
    enabled: !!bounds && showSnapLayer,
  })

  // Safety alerts layer — live alerts in the current viewport. The bounds state itself: its identity
  // changes only when the map reports new bounds (a fresh object every render re-ran the hook's
  // debounce on every render — a refetch loop).
  const { alerts: safetyAlerts, placeAlert, voteAlert, updateAlert, deleteAlert } = useSafetyAlerts(bounds)

  // Current map center — used as default pin location for hazard reports
  const currentMapCenter = { lng: viewState.longitude, lat: viewState.latitude }

  // ── Staging pin for safety alert wizard ───────────────────────────────────
  // Owned here so StagingAlertPin renders inside MapView as a map child.
  const [stagingPin, setStagingPin] = useState<{
    lng: number
    lat: number
    type: 'weather' | 'road_closure' | 'speeding' | 'general'
  } | null>(null)

  const handleWizardOpen = (
    type: 'weather' | 'road_closure' | 'speeding' | 'general',
    coords: { lng: number; lat: number }
  ) => setStagingPin({ ...coords, type })

  const handleWizardClose = () => setStagingPin(null)

  const handleAddressGeocoded = (coords: { lng: number; lat: number }) =>
    setStagingPin((prev) => (prev ? { ...prev, ...coords } : null))

  const handleStagingPinDragEnd = (coords: { lng: number; lat: number }) =>
    setStagingPin((prev) => (prev ? { ...prev, ...coords } : null))

  // currentUserId for owner-gated actions on safety alert markers
  const currentUserId = profile?.id ?? null

  // Map real resources to MapResource interface
  const mapResources: MapResource[] = useMemo(() => {
    return realResources as MapResource[]
  }, [realResources])

  // Resource source: exhaustive server search when a query is active, otherwise
  // the existing viewport-bounded browse list. Category chips apply to either.
  const filteredResources = useMemo(() => {
    let filtered = isSearchActive ? searchMapResources : mapResources
    if (selectedCategory) {
      filtered = filtered.filter((r) => r.category === selectedCategory)
    }
    return filtered
  }, [isSearchActive, searchMapResources, mapResources, selectedCategory])

  // Sort filtered resources by proximity to current map center. Ungeocoded
  // search results (NaN coords) sort last and never get a distance label.
  const sortedResources = useMemo(() => {
    return [...filteredResources]
      .sort((a, b) => {
        const distA = Number.isNaN(a.latitude) || Number.isNaN(a.longitude)
          ? Infinity
          : Math.hypot(a.latitude - viewState.latitude, a.longitude - viewState.longitude)
        const distB = Number.isNaN(b.latitude) || Number.isNaN(b.longitude)
          ? Infinity
          : Math.hypot(b.latitude - viewState.latitude, b.longitude - viewState.longitude)
        return distA - distB
      })
      .map((r) => ({
        ...r,
        distance: userOrigin && !Number.isNaN(r.latitude) && !Number.isNaN(r.longitude)
          ? formatDistance(calculateDistance(userOrigin[1], userOrigin[0], r.latitude, r.longitude))
          : undefined,
      }))
  }, [filteredResources, viewState.latitude, viewState.longitude, userOrigin])

  // Mappable subset — excludes ungeocoded rows (NaN coords) from markers/clustering.
  // Those rows still render in the list above; they simply have no pin.
  const mappableResources = useMemo(
    () => filteredResources.filter((r) => !Number.isNaN(r.latitude) && !Number.isNaN(r.longitude)),
    [filteredResources]
  )

  // CINV2 (ONE PIN): drop any resource a business already renders as its leaf, so a
  // resource-linked business shows only its leaf — never also the underlying resource pin.
  const dedupedMappableResources = useMemo(
    () => dedupeResourcesForBusinesses(mappableResources, viewportBusinesses),
    [mappableResources, viewportBusinesses]
  )

  // ---- Deep-link focus (#map?focus=<kind>:<id>) -------------------------------------------------
  // The lifecycle lives in MapFocusSession (lib/map-focus.ts); these effects only forward to it.
  // Declared after the profile-centring effects so, in a commit where both run, the focus camera
  // write lands last; from then on FOCUS_CAMERA_LOCK keeps them (and the GPS fix) off the camera.
  // Keyed on the focus object, not on mount: the map stays mounted when a hashchange (a re-click in
  // the reused preview tab) delivers a new focus.
  const locale = useProfileLocale()
  const focus = panelParams.focus
  const [focusedPin, setFocusedPin] = useState<MapFocusPin | null>(null)
  const [focusMiss, setFocusMiss] = useState(false)
  const [focusSession] = useState(
    () =>
      new MapFocusSession({
        read: (target, signal) => readMapFocusPin(createClient(), target, new Date(), signal),
        camera: { setUserHasMovedMap, setHasGeocentered },
        onArrive: (target) => {
          // A link arriving from the URL replaces the last miss line and popup target.
          setFocusMiss(false)
          setFocusedPin(null)
          if (target.kind === 'resource') {
            // The resource layer is the filtered list: a leftover search or category would hide the pin.
            setSearchQuery('')
            setSelectedCategory(null)
          }
        },
        fly: (pin) => {
          mapViewRef.current?.flyTo({ center: [pin.lng, pin.lat], zoom: MAP_FOCUS_ZOOM, duration: 1000 })
          // MapView owns the live camera; this keeps the panel's copy (cluster zoom, list sort) on the
          // target too — before the style loads, flyTo emits no move events to sync it.
          setViewState({ longitude: pin.lng, latitude: pin.lat, zoom: MAP_FOCUS_ZOOM })
        },
        onFound: (pin, item) => {
          setFocusedPin(pin)
          // A resource is also selected, as a click on its pin would (the row is a MapResource from
          // the resource layer below).
          if (pin.layer === 'resource') {
            setSelectedResource(item as MapResource)
            setSheetSnap('half')
            detailsOpenerRef.current = { source: 'deeplink', id: (item as MapResource).id }
            logEvent('map.resource.open', { source: 'deeplink', width_bucket: widthBucket(window.innerWidth) })
          }
        },
        onSettle: mapFocusSettler({ logEvent, setPanelParams, setFocusMiss }),
      })
  )

  useEffect(() => {
    if (focus) focusSession.arrive(focus)
  }, [focus, focusSession])

  useEffect(() => {
    focusSession.layersUpdated({
      resource: dedupedMappableResources,
      business: viewportBusinesses,
      organization: viewportOrganizations,
      safety_alert: safetyAlerts,
    })
  }, [focusSession, dedupedMappableResources, viewportBusinesses, viewportOrganizations, safetyAlerts])

  useEffect(() => {
    focusSession.remount()
    return () => focusSession.unmount()
  }, [focusSession])

  // Use clustering for map markers
  const clusters = useCluster({
    resources: dedupedMappableResources,
    zoom: viewState.zoom,
    bounds: bounds ? [bounds.west, bounds.south, bounds.east, bounds.north] : null,
  })

  // On a non-empty search, fly the map to fit the geocoded subset of results
  // (centroid + a span-derived zoom — MapView exposes flyTo(center,zoom), not
  // a bounds-fit API). Ungeocoded results are unaffected; they stay list-only.
  useEffect(() => {
    if (!isSearchActive) return
    const geocoded = searchMapResources.filter(
      (r) => !Number.isNaN(r.latitude) && !Number.isNaN(r.longitude)
    )
    if (geocoded.length === 0) return

    const lats = geocoded.map((r) => r.latitude)
    const lngs = geocoded.map((r) => r.longitude)
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    const minLng = Math.min(...lngs)
    const maxLng = Math.max(...lngs)
    const centerLat = (minLat + maxLat) / 2
    const centerLng = (minLng + maxLng) / 2
    const maxSpan = Math.max(maxLat - minLat, maxLng - minLng)

    let zoom = 13
    if (maxSpan > 20) zoom = 3
    else if (maxSpan > 10) zoom = 4
    else if (maxSpan > 5) zoom = 5
    else if (maxSpan > 2) zoom = 6
    else if (maxSpan > 1) zoom = 8
    else if (maxSpan > 0.5) zoom = 9
    else if (maxSpan > 0.1) zoom = 11

    mapViewRef.current?.flyTo({ center: [centerLng, centerLat], zoom, duration: 1000 })
    logger.info('map.search.fly', { result_count: geocoded.length, zoom })
  }, [isSearchActive, searchMapResources])

  const handleViewStateChange = useCallback((newViewState: ViewState) => {
    setViewState(newViewState)
  }, [])

  const handleBoundsChange = useCallback(
    (newBounds: { west: number; south: number; east: number; north: number }) => {
      setBounds(newBounds)
    },
    []
  )

  const handleResourceSelect = useCallback((resource: MapResource, source: 'marker' | 'list') => {
    clearMarkerDetail()
    setSelectedResource(resource)
    detailsOpenerRef.current = { source, id: resource.id }
    logEvent('map.resource.open', { source, width_bucket: widthBucket(window.innerWidth) })
    setSheetSnap((s) => (s === 'peek' ? 'half' : s))
    // A list row pans to its pin; a pin tap leaves the map where it is, so Back returns to the same
    // view. Ungeocoded search results (NaN coords) have no pin.
    if (source === 'list' && !Number.isNaN(resource.latitude) && !Number.isNaN(resource.longitude)) {
      setViewState({
        longitude: resource.longitude,
        latitude: resource.latitude,
        zoom: 14,
      })
    }
  }, [clearMarkerDetail])

  const handleClusterClick = useCallback(
    (clusterId: number, longitude: number, latitude: number) => {
      setViewState({
        longitude,
        latitude,
        zoom: Math.min(viewState.zoom + 2, 18),
      })
    },
    [viewState.zoom]
  )

  const handleGetDirections = useCallback(() => {
    if (selectedResource) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${selectedResource.latitude},${selectedResource.longitude}`
      window.open(url, '_blank')
    }
  }, [selectedResource])

  const handleGetHelp = useCallback(
    (resourceName: string) => {
      onNavigateToChat?.(resourceName)
    },
    [onNavigateToChat]
  )

  const changeViewMode = useCallback(
    (to: 'map' | 'list') => {
      if (to === viewMode) return
      clearMarkerDetail()
      setViewMode(to)
      logEvent('map.view_mode.change', { to, width_bucket: widthBucket(window.innerWidth) })
    },
    [viewMode, clearMarkerDetail]
  )

  // Map/List tabs (APG tabs, automatic activation): an arrow key selects the other tab and moves
  // focus to it.
  const handleViewTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      e.preventDefault()
      const next = viewMode === 'map' ? 'list' : 'map'
      changeViewMode(next)
      document.getElementById(`map-tab-${next}`)?.focus()
    },
    [viewMode, changeViewMode]
  )

  const changeSheet = useCallback((to: SheetSnap, via: 'drag' | 'handle' | 'focus') => {
    setSheetSnap(to)
    logEvent('map.sheet.change', { to, via, width_bucket: widthBucket(window.innerWidth) })
  }, [])

  // ---- Where "nearest" is measured from: a chosen place, else GPS, else the profile location ----
  const listOrigin = useMemo(
    () => chosenPlace ?? (userOrigin ? { lng: userOrigin[0], lat: userOrigin[1] } : null),
    [chosenPlace, userOrigin]
  )
  const nearest = useNearestResources(listOrigin, !authLoading)

  // Location outcome, once per answer (coarse enum only).
  useEffect(() => {
    if (position) logEvent('map.location.resolve', { outcome: 'granted', width_bucket: widthBucket(window.innerWidth) })
  }, [position])
  useEffect(() => {
    if (geoError) {
      logEvent('map.location.resolve', {
        outcome: geoError.code === 1 ? 'denied' : 'unavailable',
        width_bucket: widthBucket(window.innerWidth),
      })
    }
  }, [geoError])

  const useMyLocation = useCallback(() => {
    setChosenPlace(null)
    setHasGeocentered(false)
    geoRequestStartRef.current = Date.now()
    getCurrentPosition()
  }, [getCurrentPosition])

  // Town or ZIP → centre of the map and the list. Same Mapbox forward geocode the profile-city
  // centring above uses (the /api/geocode route needs a street and a signed-in member).
  const choosePlace = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      const q = placeQuery.trim()
      if (!q) return
      setPlaceStatus('busy')
      let found: [number, number] | null = null
      let name = q
      try {
        const res = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?access_token=${process.env.NEXT_PUBLIC_MAPBOX_TOKEN}&country=us&types=postcode,place,locality&limit=1`,
          { signal: AbortSignal.timeout(GEOCODE_TIMEOUT_MS) }
        )
        const data = await res.json()
        found = (data.features?.[0]?.center as [number, number] | undefined) ?? null
        if (typeof data.features?.[0]?.text === 'string') name = data.features[0].text
      } catch {
        found = null
      }
      logEvent('map.location.resolve', { outcome: found ? 'place_chosen' : 'place_not_found', width_bucket: widthBucket(window.innerWidth) })
      if (!found) return setPlaceStatus('not_found')
      setPlaceStatus('idle')
      setChosenPlace({ lng: found[0], lat: found[1], name })
      setUserHasMovedMap(true)
      setViewState({ longitude: found[0], latitude: found[1], zoom: 12 })
      mapViewRef.current?.flyTo({ center: found, zoom: 12, duration: 1000 })
    },
    [placeQuery]
  )

  // The list (sheet, side panel and List view): nearest first from listOrigin. A search, or no
  // origin yet, falls back to the loaded rows ordered by distance from the map centre.
  const listRows: MapResource[] = useMemo(() => {
    const base: MapResource[] =
      !isSearchActive && listOrigin
        ? nearest.rows.map((r) => ({ ...r, distance: formatDistance(r.distanceKm) }))
        : sortedResources
    return selectedCategory ? base.filter((r) => r.category === selectedCategory) : base
  }, [isSearchActive, listOrigin, nearest.rows, sortedResources, selectedCategory])
  // Before a place is known the map is covered by "choose a place" (it would otherwise sit on the
  // US centroid) until GPS, the profile location, a typed town/ZIP, a search or "Browse the map"
  // gives it one; a followed #map?focus= link browses straight to its pin.
  const needsPlace = !listOrigin && !browseMap && !isSearchActive && !panelParams?.focus && !focusedPin
  // What the list order is measured from — always stated in the count line.
  const listOrder: 'countSearch' | 'countNearPlace' | 'countNearYou' | 'countMapArea' = isSearchActive
    ? 'countSearch'
    : chosenPlace
      ? 'countNearPlace'
      : listOrigin
        ? 'countNearYou'
        : 'countMapArea'
  const listLoading = isSearchActive ? searchLoading : listOrigin ? nearest.loading : resourcesLoading
  const listError = isSearchActive ? searchError : listOrigin ? nearest.error : resourcesError

  // Back from details hands focus to the row or pin that opened it.
  const closeDetails = useCallback(() => {
    setSelectedResource(null)
    const opener = detailsOpenerRef.current
    if (!opener) return
    const id = CSS.escape(opener.id)
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(
          opener.source === 'list'
            ? `[data-control="list-row"][data-resource-id="${id}"]`
            : `#map-view-panel button[data-marker-kind="resource"][data-resource-id="${id}"]`
        )
        ?.focus({ preventScroll: true })
    })
  }, [])

  const handleMessage = useCallback(() => {
    setActivePanel('messages')
  }, [setActivePanel])

  const markerDetailHost = useMemo<MarkerDetailHost>(
    () => ({ activeKey: markerDetailKey, setActive: setMarkerDetail, slot: detailSlot }),
    [markerDetailKey, setMarkerDetail, detailSlot]
  )
  // The one element marker details portal into (in the sheet on phones, the side panel at md+).
  const markerSlot = (
    <div
      ref={setDetailSlot}
      hidden={!markerDetailKey}
      data-testid="map-marker-detail-slot"
      className="text-stone-900 [&_button]:min-h-11 [&_[role=combobox]]:min-h-11 [&_[role=dialog]]:pr-12 [&_[data-control=marker-detail-close]]:h-11 [&_[data-control=marker-detail-close]]:w-11"
    />
  )

  const detailContent = !selectedResource ? null : selectedResource.is_volunteer_resource ? (
    <VolunteerResourceDetail resource={selectedResource} onClose={closeDetails} onNavigateToMessages={handleMessage} />
  ) : (
    <ResourceDetail
      resource={selectedResource}
      locale={locale}
      onClose={closeDetails}
      onGetDirections={handleGetDirections}
      onGetHelp={handleGetHelp}
      onSaveResource={(r) =>
        saveResource({
          resource_name: r.name,
          resource_category: r.category || null,
          resource_address: [r.address_line1, r.city, r.state].filter(Boolean).join(', ') || null,
          resource_phone: r.phone || null,
          resource_website: r.website || null,
        })
      }
      isSaved={isResourceSavedByName(selectedResource.name)}
    />
  )

  const t = (k: Parameters<typeof mapMemberT>[1]) => mapMemberT(locale, k)

  // "Choose a place" entry: shown while there is no origin, and after a denied/failed GPS request.
  const placeEntry = (
    <form onSubmit={choosePlace} data-testid="map-choose-place" className="rounded-xl bg-white p-3 shadow-sm space-y-2">
      {geoError && <p className="text-sm text-stone-700">{t('locationOff')}</p>}
      <p className="text-sm font-medium text-stone-900">{t('choosePlace')}</p>
      <div className="flex gap-2">
        <label className="sr-only" htmlFor="map-place-input">{t('placeLabel')}</label>
        <Input
          id="map-place-input"
          data-control="denied-zip"
          value={placeQuery}
          onChange={(e) => { setPlaceQuery(e.target.value); setPlaceStatus('idle') }}
          placeholder={t('placeLabel')}
          aria-invalid={placeStatus === 'not_found' || undefined}
          aria-describedby={placeStatus === 'not_found' ? 'map-place-status' : undefined}
          autoComplete="postal-code"
          className="h-11 min-w-0 flex-1 text-stone-900 placeholder:text-stone-500"
        />
        <Button type="submit" data-control="denied-go" className="h-11 min-w-11 bg-[#4a5d23] text-white hover:bg-[#3a4a1a]" disabled={placeStatus === 'busy'}>
          {placeStatus === 'busy' ? <Loader2 className="w-4 h-4 animate-spin" /> : t('go')}
        </Button>
      </div>
      {/* Always mounted, so the message is announced when it appears. */}
      <p id="map-place-status" role="status" data-testid="map-place-status" className="text-sm text-red-800 empty:sr-only">
        {placeStatus === 'not_found' ? t('placeNotFound') : null}
      </p>
      <button type="button" data-control="denied-retry" onClick={useMyLocation} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#4a5d23] underline">
        <LocateFixed className="w-4 h-4" />
        {t('useMyLocation')}
      </button>
    </form>
  )

  const listBody = (
    <div className="space-y-1" data-testid="map-resource-list-rows">
      {(!listOrigin || geoError) && !isSearchActive && placeEntry}
      {!needsPlace && listRows.map((resource) => (
        <ResourceListItem
          key={resource.id}
          resource={resource}
          locale={locale}
          isSelected={selectedResource?.id === resource.id}
          onClick={() => handleResourceSelect(resource, 'list')}
        />
      ))}
      {!needsPlace && listLoading && (
        <div className="text-center py-6 text-stone-600" role="status">
          <Loader2 className="w-6 h-6 mx-auto mb-2 animate-spin" />
          <p className="text-sm">{t('loading')}</p>
        </div>
      )}
      {!needsPlace && !listLoading && listError && (
        <div data-testid="map-resource-error" className="text-center py-6 text-stone-700 px-2 space-y-2">
          <p className="text-sm">{t('loadError')}</p>
          {listOrigin && !isSearchActive && (
            <Button variant="outline" className="min-h-11" data-control="error-retry" onClick={nearest.retry}>{t('retry')}</Button>
          )}
          <button
            type="button"
            data-testid="map-ask-assistant-btn"
            data-control="error-assistant"
            onClick={() => handleAskAssistantAboutMapError(listError)}
            className="flex w-full min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#4a5d23] text-white text-sm font-medium hover:bg-[#3d4d1c]"
          >
            <MessageCircle className="w-4 h-4" />
            {t('getHelp')}
          </button>
        </div>
      )}
      {!needsPlace && !listLoading && !listError && listRows.length === 0 && (

        <p data-testid="map-empty" className="text-center py-6 text-sm text-stone-700">
          {isSearchActive ? <>&ldquo;{trimmedSearchQuery}&rdquo; — </> : null}
          {t('empty')}
        </p>
      )}
    </div>
  )

  // A polite status region that stays mounted while details cover it (hidden), so a changed count
  // or place is announced once and a re-render or Back is not.
  const countLine = (hide: boolean) => (
    <div role="status" data-testid="map-count-status" hidden={hide || needsPlace}>
      {needsPlace ? null : (
        <p className="px-4 pb-2 text-sm font-medium text-stone-800" data-testid="map-sheet-count" data-order={listOrder}>
          {t(listOrder).replace('{n}', String(listRows.length)).replace('{place}', chosenPlace?.name ?? '')}
        </p>
      )}
    </div>
  )

  return (
    <div data-view-mode={viewMode} className="h-full flex flex-col gap-2 md:gap-3 min-h-0" dir={dir(locale)} lang={locale}>
      {/* Top bar: search, category filter, Map | List */}
      <div className="shrink-0 space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-600" aria-hidden />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              data-control="search"
              className="h-11 ps-9 text-stone-900 placeholder:text-stone-500"
            />
          </div>
          <Button
            variant={showCategoryFilter ? 'secondary' : 'outline'}
            size="icon"
            className="h-11 w-11 shrink-0"
            data-control="filter-open"
            aria-expanded={showCategoryFilter}
            aria-label={t('filterCategories')}
            onClick={() => setShowCategoryFilter(!showCategoryFilter)}
          >
            <Filter className="w-4 h-4" />
          </Button>
          <div role="tablist" aria-label={t('viewSwitch')} className="flex shrink-0 rounded-lg bg-stone-200 p-0.5">
            {(['map', 'list'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                id={`map-tab-${mode}`}
                aria-selected={viewMode === mode}
                aria-controls={mode === 'map' ? 'map-view-panel' : 'map-list-panel'}
                tabIndex={viewMode === mode ? 0 : -1}
                onClick={() => changeViewMode(mode)}
                onKeyDown={handleViewTabKeyDown}
                className={`inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-md px-2 text-sm font-medium ${
                  viewMode === mode ? 'bg-[#4a5d23] text-white' : 'text-stone-800 hover:bg-stone-300'
                }`}
              >
                {mode === 'map' ? <MapIcon className="w-4 h-4" aria-hidden /> : <List className="w-4 h-4" aria-hidden />}
                <span className="max-[359px]:sr-only">{t(mode === 'map' ? 'mapTab' : 'listTab')}</span>
              </button>
            ))}
          </div>
        </div>
        {showCategoryFilter && (
          <div className="flex gap-1.5 overflow-x-auto pb-1" data-testid="map-category-chips">
            <button
              type="button"
              aria-pressed={!selectedCategory}
              data-control="filter-category"
              onClick={() => setSelectedCategory(null)}
              className={`shrink-0 min-h-10 px-3 rounded-full text-sm font-medium ${!selectedCategory ? 'bg-[#4a5d23] text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`}
            >
              {t('all')}
            </button>
            {['food', 'housing', 'healthcare', 'employment', 'education', 'legal', 'eitc_tax_filing', 'free_legal', 'prenatal_natal_care', 'waste_disposal', 'free_camping', 'free_goods_donation'].map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={selectedCategory === key}
                data-control="filter-category"
                onClick={() => setSelectedCategory(selectedCategory === key ? null : key)}
                className={`shrink-0 min-h-10 px-3 rounded-full text-sm font-medium whitespace-nowrap ${selectedCategory === key ? 'bg-[#4a5d23] text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`}
              >
                {resourceCategoryLabel(key, locale)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* List view: the nearest-first list on its own (every width). */}
      <div
        id="map-list-panel"
        role="tabpanel"
        aria-labelledby="map-tab-list"
        data-testid="map-resource-list"
        hidden={viewMode !== 'list'}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {viewMode === 'list' && <>{countLine(!!selectedResource)}{selectedResource ? <div className="p-1">{detailContent}</div> : listBody}</>}
      </div>

      {/* Map view: the map fills the slot; phones get the bottom sheet, md+ a start-side panel. */}
      <div className={`min-h-0 flex-1 flex gap-3 ${viewMode === 'list' ? 'hidden' : ''}`}>
        {!isPhone && viewMode === 'map' && !needsPlace && (
          <aside aria-label={t('sheetLabel')} data-testid="map-side-panel" className="w-72 lg:w-80 shrink-0 overflow-y-auto rounded-xl bg-[#faf9f6] p-2">
            {markerSlot}
            {countLine(!!(markerDetailKey || selectedResource))}
            {markerDetailKey ? null : selectedResource ? detailContent : listBody}
          </aside>
        )}
        <div id="map-view-panel" role="tabpanel" aria-labelledby="map-tab-map" className="relative flex-1 min-w-0 rounded-xl overflow-clip">
          {/* While the choose-a-place gate covers the map, nothing behind it is focusable or exposed. */}
          <div className="contents" inert={needsPlace} data-testid="map-behind-gate">
          <MarkerDetailHostContext.Provider value={markerDetailHost}>
          <MapView
            ref={mapViewRef}
            initialViewState={viewState}
            onViewStateChange={handleViewStateChange}
            onBoundsChange={handleBoundsChange}
            onUserInteraction={() => {
              setUserHasMovedMap(true)
              // The member has taken the map: a focus still in flight settles (abandoned), and the
              // deep-link popup target and miss line are done.
              focusSession.memberTookMap()
              setFocusedPin(null)
              setFocusMiss(false)
            }}
            className="h-full"
          >
            {clusters.map((cluster) =>
              cluster.isCluster ? (
                <ClusterMarker
                  key={cluster.id}
                  longitude={cluster.longitude}
                  latitude={cluster.latitude}
                  pointCount={cluster.pointCount!}
                  onClick={() => handleClusterClick(cluster.clusterId!, cluster.longitude, cluster.latitude)}
                />
              ) : cluster.resource?.is_volunteer_resource ? (
                <VolunteerMarker
                  key={cluster.id}
                  resource={cluster.resource}
                  onClick={() => handleResourceSelect(cluster.resource as MapResource, 'marker')}
                />
              ) : (
                <ResourceMarker
                  key={cluster.id}
                  resource={cluster.resource!}
                  onClick={() => handleResourceSelect(cluster.resource as MapResource, 'marker')}
                  focused={isFocusedPin(focusedPin, 'resource', cluster.resource!.id)}
                  adminEdit
                  locale={locale}
                  detailsInSheet
                  sheetOpen={selectedResource?.id === cluster.resource!.id}
                />
              )
            )}
            {/* SNAP food-access layer — distinct green food-basket markers, isolated
                from resource markers/clustering. Toggled via showSnapLayer. */}
            {showSnapLayer &&
              snapRetailers.map((retailer) => <SnapRetailerMarker key={`snap-${retailer.id}`} retailer={retailer} />)}
            {/* P4a local-business leaf layer — one unclustered leaf per approved business (CINV2). */}
            {viewportBusinesses.map((business) => (
              <BusinessMarker
                key={`business-${business.id}`}
                business={business}
                focused={isFocusedPin(focusedPin, 'business', business.id)}
                locale={locale}
              />
            ))}
            {/* Org leaf layer — one unclustered indigo pin per active located non-business org. */}
            {viewportOrganizations.map((organization) => (
              <OrgMarker
                key={`org-${organization.id}`}
                organization={organization}
                focused={isFocusedPin(focusedPin, 'organization', organization.id)}
                locale={locale}
              />
            ))}
            {/* Safety alert markers — rendered on top of resource markers */}
            {safetyAlerts.map((alert) => (
              <SafetyAlertMarker
                key={alert.id}
                alert={alert}
                onVote={voteAlert}
                currentUserId={currentUserId}
                onUpdate={updateAlert}
                onDelete={deleteAlert}
                focused={isFocusedPin(focusedPin, 'safety_alert', alert.id)}
              />
            ))}
            {/* Staging pin — shown while safety alert wizard is open */}
            {stagingPin && (
              <StagingAlertPin
                lng={stagingPin.lng}
                lat={stagingPin.lat}
                type={stagingPin.type}
                onDrag={handleStagingPinDragEnd}
                onDragEnd={handleStagingPinDragEnd}
              />
            )}
          </MapView>
          </MarkerDetailHostContext.Provider>
          {/* Deep-link miss: always mounted so the line is announced politely when it appears. */}
          <p
            role="status"
            data-testid="map-focus-miss"
            className={
              focusMiss
                ? 'absolute top-14 left-1/2 z-10 max-w-[90%] -translate-x-1/2 rounded-lg border border-stone-200 bg-white/95 px-3 py-2 text-sm text-stone-800 shadow-md'
                : 'sr-only'
            }
          >
            {focusMiss ? t('focusNotOnMap') : ''}
          </p>
          {/* SNAP food-access layer toggle — top start, clear of the top-end map controls */}
          <button
            type="button"
            data-control="snap-toggle"
            onClick={() => setShowSnapLayer((v) => !v)}
            aria-pressed={showSnapLayer}
            title={showSnapLayer ? 'Hide SNAP food-access retailers' : 'Show SNAP food-access retailers'}
            className={`absolute top-3 start-3 z-10 inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium shadow-md transition-colors ${
              showSnapLayer ? 'bg-[#15803d] text-white hover:bg-[#116631]' : 'bg-white/95 text-stone-700 hover:bg-white'
            }`}
          >
            <ShoppingBasket className="h-3.5 w-3.5" />
            SNAP
          </button>
          {/* Report/volunteer controls sit above the sheet's peek on phones. */}
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 z-30 [&>*]:pointer-events-auto ${
              isPhone ? (sheetSnap === 'peek' ? 'bottom-[120px]' : 'bottom-1/2') : 'bottom-0'
            }`}
          >
            {/* Bubble menu — all roles report hazards; providers also add resources */}
            <HazardBubbleMenu
              viewCenter={currentMapCenter}
              onPlaceAlert={placeAlert}
              onAddResource={() => setVolunteerFabOpen(true)}
              onWizardOpen={handleWizardOpen}
              onWizardClose={handleWizardClose}
              onAddressGeocoded={handleAddressGeocoded}
              stagingCoords={stagingPin ? { lng: stagingPin.lng, lat: stagingPin.lat } : null}
              externalOpen={hazardMenuOpen}
              onExternalOpenChange={setHazardMenuOpen}
            />
            {/* VolunteerResourceFAB kept for providers — controlled via volunteerFabOpen */}
            <VolunteerResourceFAB externalOpen={volunteerFabOpen} onExternalOpenChange={setVolunteerFabOpen} />
          </div>
          </div>
          {needsPlace && (
            <div data-testid="map-place-gate" className="absolute inset-0 z-40 overflow-y-auto bg-[#faf9f6] p-4">
              <div className="mx-auto w-full max-w-sm space-y-3 pt-4">
                {authLoading ? (
                  <Loader2 className="mx-auto w-6 h-6 animate-spin text-stone-600" aria-label={t('loading')} />
                ) : (
                  <>
                    {placeEntry}
                    <Button variant="outline" className="w-full min-h-11" data-control="browse-map" onClick={() => setBrowseMap(true)}>
                      {t('browseMap')}
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
          {isPhone && !needsPlace && (
            <BottomSheet
              snap={sheetSnap}
              onSnapChange={changeSheet}
              label={t('sheetLabel')}
              handleLabel={t('sheetHandle').replace('{state}', t(SHEET_STATE_KEY[sheetSnap]))}
              header={countLine(!!(selectedResource || markerDetailKey))}
            >
              {markerSlot}
              {markerDetailKey ? null : selectedResource ? detailContent : listBody}
            </BottomSheet>
          )}
        </div>
      </div>
    </div>
  )
}
