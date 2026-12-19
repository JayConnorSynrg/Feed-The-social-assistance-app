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
  Star,
  CheckCircle,
  X,
  List,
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
import { useSafetyAlerts } from '@/hooks/use-safety-alerts'
import { logger, logEvent } from '@/lib/logger'
import { createClient } from '@/lib/supabase/client'
import { useProfileLocale } from '@/hooks/use-profile-locale'
import { dir, type Locale } from '@/lib/i18n'
import { ClientAdminEditLink } from '@/components/admin/client-admin-edit-link'
import { mapMemberT } from '@/lib/i18n-map-member'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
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
import { getCategoryLabel, getCategoryTailwind } from '@/lib/resource-categories'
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
// Below Tailwind's md breakpoint (48rem) the map panel stacks: one of map or list at a time, and
// resource details open in a bottom sheet over the page instead of a third column.
const PHONE_QUERY = '(max-width: 767.98px)'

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
  hours?: string
  rating?: number
  status?: 'open' | 'closed' | 'unknown'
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
}

function ResourceListItem({ resource, isSelected, onClick }: ResourceListItemProps) {
  const categoryColor = getCategoryTailwind(resource.category)
  const categoryLabel = getCategoryLabel(resource.category)

  return (
    <button
      onClick={onClick}
      data-resource-id={resource.id}
      className={`w-full text-left p-3 rounded-xl border transition-all ${
        isSelected
          ? 'border-primary bg-primary/5'
          : 'border-transparent hover:border-border hover:bg-muted/50'
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-medium text-sm line-clamp-1 text-stone-900">{resource.name}</h3>
            {resource.is_verified && (
              <CheckCircle className="w-3.5 h-3.5 text-primary flex-shrink-0" />
            )}
          </div>
          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${categoryColor}`}>
            {categoryLabel}
          </span>
        </div>
        <span
          className={`text-[10px] px-1.5 py-0.5 rounded ${
            resource.status === 'open'
              ? 'bg-green-100 text-green-700'
              : 'bg-red-100 text-red-700'
          }`}
        >
          {resource.status === 'open' ? 'Open' : 'Closed'}
        </span>
      </div>

      <div className="flex items-center gap-3 text-xs text-stone-600">
        {(() => {
          const addr = [resource.address_line1, resource.city, resource.state].filter(Boolean).join(', ')
          if (!addr && !resource.distance) return null
          return (
            <span className="flex items-center gap-1 min-w-0">
              <MapPin className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">
                {addr}
                {addr && resource.distance ? ' · ' : ''}
                {resource.distance ?? ''}
              </span>
            </span>
          )
        })()}
        {resource.rating && (
          <span className="flex items-center gap-1">
            <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
            {resource.rating}
          </span>
        )}
      </div>
    </button>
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
  /** Language of the admin-only "Edit in admin" link. */
  locale: Locale
}

export function ResourceDetail({ resource, onClose, onGetDirections, onGetHelp, onSaveResource, isSaved, locale }: ResourceDetailProps) {
  const categoryColor = getCategoryTailwind(resource.category)
  const categoryLabel = getCategoryLabel(resource.category)

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="font-semibold">{resource.name}</h2>
            {resource.is_verified && (
              <CheckCircle className="w-4 h-4 text-primary" />
            )}
          </div>
          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${categoryColor}`}>
            {categoryLabel}
          </span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close details"
          className="p-2.5 max-md:p-3.5 hover:bg-muted rounded-lg"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Description */}
      {resource.description && (
        <p className="text-sm text-stone-600 mb-4">{resource.description}</p>
      )}

      {/* Details */}
      <div className="space-y-3 flex-1">
        <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
          <MapPin className="w-4 h-4 text-stone-600 mt-0.5" />
          <div>
            <p className="text-sm text-stone-800">{resource.address_line1}</p>
            <p className="text-sm text-stone-600">
              {resource.city}, {resource.state} {resource.zip_code}
            </p>
          </div>
        </div>

        {resource.phone && (
          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <Phone className="w-4 h-4 text-stone-600" />
            <a href={`tel:${resource.phone}`} className="text-sm text-stone-800 hover:text-primary">
              {resource.phone}
            </a>
          </div>
        )}

        {resource.website && (
          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <Globe className="w-4 h-4 text-stone-600" />
            <a href={resource.website} className="text-sm text-stone-800 hover:text-primary" target="_blank" rel="noopener noreferrer">
              {resource.website.replace('https://', '')}
            </a>
          </div>
        )}

        {resource.hours && (
          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <Clock className="w-4 h-4 text-stone-600" />
            <p className="text-sm text-stone-800">{resource.hours}</p>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="pt-4 space-y-2">
        <Button className="w-full" size="sm" onClick={onGetDirections}>
          <Navigation className="w-4 h-4 mr-2" />
          Get Directions
        </Button>
        <Button
          className="w-full bg-[#4a5d23] hover:bg-[#3a4a1a] text-white"
          size="sm"
          onClick={() => onGetHelp(resource.name)}
        >
          <MessageCircle className="w-4 h-4 mr-2" />
          Get Help
        </Button>
        <Button
          variant="outline"
          className={`w-full ${isSaved ? 'bg-amber-50 border-amber-200 text-amber-700' : ''}`}
          size="sm"
          onClick={() => onSaveResource?.(resource)}
          disabled={isSaved}
        >
          {isSaved ? 'Saved' : 'Save Resource'}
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
  // What opened the details (list row or marker), so closing the phone sheet hands focus back to it.
  const detailsOpenerRef = useRef<{ source: 'marker' | 'list' | 'deeplink'; id: string } | null>(null)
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

  // One-shot: open hazard menu when panelParams.openSafetyReport is set (cross-panel nav)
  useEffect(() => {
    if (!panelParams?.openSafetyReport) return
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
    return realResources.map((r) => ({
      ...r,
      hours: r.hours_of_operation
        ? Object.entries(r.hours_of_operation).map(([day, hours]) => `${day}: ${hours}`).join(', ')
        : undefined,
    }))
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
    setSelectedResource(resource)
    detailsOpenerRef.current = { source, id: resource.id }
    logEvent('map.resource.open', { source, width_bucket: widthBucket(window.innerWidth) })
    // Pan to selected resource — skip for ungeocoded search results (NaN coords)
    if (!Number.isNaN(resource.latitude) && !Number.isNaN(resource.longitude)) {
      setViewState({
        longitude: resource.longitude,
        latitude: resource.latitude,
        zoom: 14,
      })
    }
  }, [])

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
      setViewMode(to)
      logEvent('map.view_mode.change', { to, width_bucket: widthBucket(window.innerWidth) })
    },
    [viewMode]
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

  // Closing the phone sheet returns focus to the row or marker that opened it (WebKit does not
  // focus a tapped button, so the dialog's own "previously focused element" can be <body>).
  const focusDetailsOpener = useCallback((e: Event) => {
    const opener = detailsOpenerRef.current
    if (!opener) return
    const id = CSS.escape(opener.id)
    const el =
      opener.source === 'list'
        ? document.querySelector<HTMLElement>(`#map-list-panel [data-resource-id="${id}"]`)
        : document.querySelector<HTMLElement>(`#map-view-panel button[data-marker-kind="resource"][data-resource-id="${id}"]`)
    if (!el) return
    e.preventDefault()
    el.focus({ preventScroll: true })
  }, [])

  const handleMessage = useCallback(() => {
    setActivePanel('messages')
  }, [setActivePanel])

  // The phone sheet shows the resource it opened with until it has fully closed: selection clears
  // the moment closing starts, and Radix keeps the sheet mounted while any exit animation runs, so
  // the sheet renders the last selected resource (React's "store information from previous renders"
  // pattern). A new selection always wins, so opening another resource shows it immediately.
  const [lastSelectedResource, setLastSelectedResource] = useState<MapResource | null>(null)
  if (selectedResource && selectedResource !== lastSelectedResource) {
    setLastSelectedResource(selectedResource)
  }
  const sheetResource = selectedResource ?? lastSelectedResource

  const renderDetail = (resource: MapResource | null) => !resource ? null : resource.is_volunteer_resource ? (
    <VolunteerResourceDetail
      resource={resource}
      onClose={() => setSelectedResource(null)}
      onNavigateToMessages={handleMessage}
    />
  ) : (
    <ResourceDetail
      resource={resource}
      locale={locale}
      onClose={() => setSelectedResource(null)}
      onGetDirections={handleGetDirections}
      onGetHelp={handleGetHelp}
      onSaveResource={(r) =>
        saveResource({
          resource_name: r.name,
          resource_category: r.category || null,
          resource_address:
            [r.address_line1, r.city, r.state].filter(Boolean).join(', ') || null,
          resource_phone: r.phone || null,
          resource_website: r.website || null,
        })
      }
      isSaved={isResourceSavedByName(resource.name)}
    />
  )

  return (
    <div
      data-view-mode={viewMode}
      className={`h-full flex flex-col md:flex-row gap-4 ${viewMode === 'list' ? 'max-md:[&_#map-view-panel]:hidden' : ''}`}
    >
      {/* Left Panel: Resource List (on phones: the search header always, the list only in List view) */}
      <div className={`w-full md:w-64 flex-shrink-0 flex flex-col overflow-hidden ${viewMode === 'list' ? 'max-md:flex-1 max-md:min-h-0' : ''}`}>
        {/* Search Header */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">Resources</h2>
            <div
              role="tablist"
              aria-label="Map or list view"
              className="flex gap-1"
            >
              <Button
                role="tab"
                aria-selected={viewMode === 'map'}
                aria-controls="map-view-panel"
                id="map-tab-map"
                tabIndex={viewMode === 'map' ? 0 : -1}
                variant="ghost"
                size="icon"
                className={`h-8 w-8 max-md:h-11 max-md:w-11 ${viewMode === 'map' ? 'bg-[#4a5d23] text-white hover:bg-[#3a4a1a]' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'}`}
                onClick={() => changeViewMode('map')}
                onKeyDown={handleViewTabKeyDown}
              >
                <MapIcon className="w-4 h-4" />
                <span className="sr-only">Map view</span>
              </Button>
              <Button
                role="tab"
                aria-selected={viewMode === 'list'}
                aria-controls="map-list-panel"
                id="map-tab-list"
                tabIndex={viewMode === 'list' ? 0 : -1}
                variant="ghost"
                size="icon"
                className={`h-8 w-8 max-md:h-11 max-md:w-11 ${viewMode === 'list' ? 'bg-[#4a5d23] text-white hover:bg-[#3a4a1a]' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'}`}
                onClick={() => changeViewMode('list')}
                onKeyDown={handleViewTabKeyDown}
              >
                <List className="w-4 h-4" />
                <span className="sr-only">List view</span>
              </Button>
            </div>
          </div>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-600" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="pl-9"
              />
            </div>
            <Button
              variant={showCategoryFilter ? 'secondary' : 'outline'}
              size="icon"
              aria-label={mapMemberT(locale, 'filterCategories')}
              onClick={() => setShowCategoryFilter(!showCategoryFilter)}
            >
              <Filter className="w-4 h-4" />
            </Button>
          </div>
          {showCategoryFilter && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              <button
                aria-pressed={!selectedCategory}
                onClick={() => setSelectedCategory(null)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  !selectedCategory ? 'bg-[#4a5d23] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                All
              </button>
              {[
                'food','housing','healthcare','employment','education','legal',
                'eitc_tax_filing','free_legal','prenatal_natal_care',
                'waste_disposal','free_camping','free_goods_donation',
              ].map((key) => (
                <button
                  key={key}
                  aria-pressed={selectedCategory === key}
                  onClick={() => setSelectedCategory(selectedCategory === key ? null : key)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                    selectedCategory === key ? 'bg-[#4a5d23] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {getCategoryLabel(key)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Resource List */}
        <div
          id="map-list-panel"
          role="tabpanel"
          aria-labelledby="map-tab-list"
          data-testid="map-resource-list"
          className={`flex-1 relative overflow-hidden ${viewMode === 'map' ? 'max-md:hidden' : ''}`}>
          <div className="h-full overflow-y-auto space-y-1 pb-8">
            {sortedResources.map((resource) => (
              <ResourceListItem
                key={resource.id}
                resource={resource}
                isSelected={selectedResource?.id === resource.id}
                onClick={() => handleResourceSelect(resource, 'list')}
              />
            ))}
            {(isSearchActive ? searchLoading : resourcesLoading) && (
              <div className="text-center py-8 text-stone-600">
                <Loader2 className="w-6 h-6 mx-auto mb-2 animate-spin" />
                <p className="text-xs">{isSearchActive ? 'Searching...' : 'Loading resources...'}</p>
              </div>
            )}
            {!isSearchActive && !resourcesLoading && resourcesError && (
              <div data-testid="map-resource-error" className="text-center py-8 text-stone-600 px-2">
                <MapPin className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm text-stone-700 mb-1">Couldn&apos;t load resources</p>
                <p className="text-xs text-stone-500 mb-3">Check your connection and try again.</p>
                <button
                  data-testid="map-ask-assistant-btn"
                  onClick={() => handleAskAssistantAboutMapError(resourcesError)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4a5d23] text-white text-xs font-medium hover:bg-[#3d4d1c] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Ask the assistant what happened
                </button>
              </div>
            )}
            {isSearchActive && !searchLoading && searchError && (
              <div data-testid="map-search-error" className="text-center py-8 text-stone-600 px-2">
                <MapPin className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm text-stone-700 mb-1">Search failed</p>
                <p className="text-xs text-stone-500">Check your connection and try again.</p>
              </div>
            )}
            {!isSearchActive && !resourcesLoading && !resourcesError && sortedResources.length === 0 && (
              <div className="text-center py-8 text-stone-600">
                <MapPin className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No resources found</p>
                <p className="text-xs mt-1">Pan the map to search this area</p>
              </div>
            )}
            {isSearchActive && !searchLoading && !searchError && sortedResources.length === 0 && (
              <div className="text-center py-8 text-stone-600">
                <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No results for &ldquo;{trimmedSearchQuery}&rdquo;</p>
              </div>
            )}
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#faf9f6] to-transparent pointer-events-none" />
        </div>
      </div>

      {/* Center: Interactive Map */}
      <div id="map-view-panel" role="tabpanel" aria-labelledby="map-tab-map" className="relative flex-1 min-w-0 rounded-xl overflow-hidden">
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
                onClick={() =>
                  handleClusterClick(
                    cluster.clusterId!,
                    cluster.longitude,
                    cluster.latitude
                  )
                }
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
                detailsInSheet={isPhone}
                sheetOpen={isPhone && selectedResource?.id === cluster.resource!.id}
              />
            )
          )}
          {/* SNAP food-access layer — distinct green food-basket markers, isolated
              from resource markers/clustering. Toggled via showSnapLayer. */}
          {showSnapLayer &&
            snapRetailers.map((retailer) => (
              <SnapRetailerMarker key={`snap-${retailer.id}`} retailer={retailer} />
            ))}
          {/* P4a local-business leaf layer — one unclustered leaf per approved business
              (CINV2), independent of the resource cluster pipeline. */}
          {viewportBusinesses.map((business) => (
            <BusinessMarker
              key={`business-${business.id}`}
              business={business}
              focused={isFocusedPin(focusedPin, 'business', business.id)}
              locale={locale}
            />
          ))}
          {/* Org leaf layer — one unclustered indigo pin per active located non-business org,
              independent of the resource cluster pipeline and the business layer. */}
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
        {/* Deep-link miss: always mounted so the line is announced politely when it appears. */}
        <p
          role="status"
          lang={locale}
          dir={dir(locale)}
          data-testid="map-focus-miss"
          className={
            focusMiss
              ? 'absolute bottom-4 left-1/2 z-10 max-w-[90%] -translate-x-1/2 rounded-lg border border-stone-200 bg-white/95 px-3 py-2 text-sm text-stone-800 shadow-md'
              : 'sr-only'
          }
        >
          {focusMiss ? mapMemberT(locale, 'focusNotOnMap') : ''}
        </p>
        {/* SNAP food-access layer toggle — top-left, clear of the top-right map controls */}
        <button
          type="button"
          onClick={() => setShowSnapLayer((v) => !v)}
          aria-pressed={showSnapLayer}
          title={showSnapLayer ? 'Hide SNAP food-access retailers' : 'Show SNAP food-access retailers'}
          className={`absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium shadow-md transition-colors ${
            showSnapLayer
              ? 'bg-[#15803d] text-white hover:bg-[#116631]'
              : 'bg-white/95 text-stone-700 hover:bg-white'
          }`}
        >
          <ShoppingBasket className="h-3.5 w-3.5" />
          SNAP food access
        </button>
        {/* Bubble menu — all roles report hazards; providers also add resources */}
        <HazardBubbleMenu
          viewCenter={currentMapCenter}
          onPlaceAlert={placeAlert}
          onAddResource={() => {
            // Delegate to the existing VolunteerResourceFAB by mounting it in open state.
            // Simplest approach: keep VolunteerResourceFAB mounted; it renders null for
            // non-providers automatically. The bubble menu opens VolunteerResourceFAB's
            // dialog via a shared open-state ref exposed below.
            setVolunteerFabOpen(true)
          }}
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

      {/* Right Panel: Resource Details (conditional). On phones the same details open in a modal
          bottom sheet (portalled to <body>, so the shell card's backdrop-filter cannot clip it). Closing
          it leaves the map or list exactly as it was. */}
      {selectedResource && !isPhone && (
        <div className="w-64 flex-shrink-0 bg-card/50 rounded-xl p-4 overflow-y-auto">
          {renderDetail(selectedResource)}
        </div>
      )}
      <Sheet
        open={isPhone && selectedResource !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedResource(null)
        }}
      >
        <SheetContent
          side="bottom"
          hideDefaultClose
          aria-describedby={undefined}
          data-testid="map-resource-sheet"
          className="z-[60] bg-[#faf9f6] shadow-2xl"
          overlayClassName="z-[60] bg-black/20"
          onCloseAutoFocus={focusDetailsOpener}
        >
          <SheetTitle className="sr-only">{sheetResource?.name}</SheetTitle>
          {renderDetail(sheetResource)}
        </SheetContent>
      </Sheet>
    </div>
  )
}
