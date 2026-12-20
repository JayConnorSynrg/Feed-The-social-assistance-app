'use client'

// apps/web/src/components/panels/organizations-panel.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Community → Organizations subtab. A read-only showcase of every ACTIVE NON-business organization
// (food banks, pantries, shelters, clinics, mutual aid, nonprofits, government, community, other) —
// the admin-curated directory siblings of the member-submitted local businesses. Mirrors the
// BusinessesPanel showcase surface exactly (bucketed-distance sort via the shared haversine
// calculateDistance + the server distance-bucket vocabulary — no new distance formula), but has NO
// submit form: organizations are created through the platform-admin intake, never member-submitted, so
// this panel only lists them. Platform admins also get an "Add organization" link into the admin
// setup panel.
//
// Variant D (docs/design/mobile/sections): a search field that expands to the type chips, a
// persistent result count, and B tiles — Call and Website in the always-visible bar when the row has
// them, Details expanding in place to the address, email and "Open full page" (/s/organization/[id]).
//
// Distance origin follows the map panel: device GPS only when the user opted in to location
// sharing (requested once on mount), otherwise the profile's stored lat/lng.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, Mail, MapPin, Loader2, Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useGeolocation, calculateDistance } from '@/hooks/use-geolocation'
import { logger } from '@/lib/logger'
import { distanceBucketLabel } from '@/components/feed/post-model'
import { bucketForKm, parseGeographyPoint, sortByDistanceKm } from '@/lib/business'
import { fetchApprovedOrganizations, type Organization } from '@/lib/org-data'
import { readShareLocationPref } from '@/lib/privacy-prefs'
import { useAuth } from '@/hooks/use-auth'
import { useAdminTier } from '@/hooks/use-admin-tier'
import { canCreateOrganizations } from '@/lib/admin-tier'
import { dir } from '@/lib/i18n'
import { useProfileLocale } from '@/hooks/use-profile-locale'
import { orgFormT } from '@/lib/i18n-org-forms'
import { orgsT } from '@/lib/i18n-feed-organizations'
import { feedChromeT } from '@/lib/i18n-feed-chrome'
import { orgTypeKey } from '@/components/org-form/org-labels'
import { ClientAdminEditLink } from '@/components/admin/client-admin-edit-link'
import { ADMIN_EDIT_LINK_CLASS } from '@/components/admin/admin-edit-link'
import { NON_BUSINESS_ORG_TYPES } from '@/lib/org-vocab'
import { communityT } from '@/lib/i18n-community-sections'
import { shareT } from '@/lib/i18n-share'
import { formatMessage } from '@/lib/format-message'
import { SectionSearch } from '@/components/community/section-search'
import { CategoryChips, chipOptions } from '@/components/community/category-chips'
import { DirectoryTile, TILE_MEDIA_INITIAL_CLASS } from '@/components/community/directory-tile'
import { TileLink } from '@/components/community/tile'
import { useDirectorySection } from '@/components/community/use-directory-section'

const orgTypeOf = (o: Organization): string | null => o.org_type

export function OrganizationsPanel() {
  const { position, getCurrentPosition } = useGeolocation()
  const { profile } = useAuth()
  const { tier } = useAdminTier()
  // The whole panel reads in the viewer's profile language.
  const locale = useProfileLocale()
  const supabase = createClient()

  // Device GPS only with the explicit Share Location opt-in, requested once on mount.
  useEffect(() => {
    if (!readShareLocationPref()) return
    getCurrentPosition()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [loading, setLoading] = useState(true)
  // Only whether the read failed: the server's own text goes to the log, the member reads FEED's sentence.
  const [loadError, setLoadError] = useState(false)

  const loadOrganizations = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const rows = await fetchApprovedOrganizations(supabase)
      setOrganizations(rows)
    } catch (err) {
      logger.error('organizations.list.failed', err instanceof Error ? err : new Error(String(err)))
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    loadOrganizations()
  }, [loadOrganizations])

  // Sort by bucketed distance when a position is available; else keep the name order the reader
  // returned. Distance uses the existing haversine calculateDistance (same as BusinessesPanel).
  const gpsLat = position?.coords?.latitude
  const gpsLng = position?.coords?.longitude
  const origin = useMemo<{ latitude: number; longitude: number } | null>(() => {
    if (gpsLat != null && gpsLng != null) return { latitude: gpsLat, longitude: gpsLng }
    const lat = profile?.latitude
    const lng = profile?.longitude
    if (lat != null && lng != null && (lat !== 0 || lng !== 0)) return { latitude: lat, longitude: lng }
    return null
  }, [gpsLat, gpsLng, profile?.latitude, profile?.longitude])
  const sorted = useMemo(() => {
    if (!origin) return organizations
    const kmOf = (o: Organization): number | null => {
      const pt = parseGeographyPoint(o.location)
      if (!pt) return null
      return calculateDistance(origin.latitude, origin.longitude, pt.lat, pt.lng)
    }
    return sortByDistanceKm(organizations, kmOf)
  }, [organizations, origin])

  const labelFor = useCallback(
    (o: Organization): string | null => {
      if (!origin) return null
      const pt = parseGeographyPoint(o.location)
      if (!pt) return null
      return distanceBucketLabel(bucketForKm(calculateDistance(origin.latitude, origin.longitude, pt.lat, pt.lng)), locale)
    },
    [origin, locale]
  )

  const d = useDirectorySection('organizations', sorted, orgTypeOf)
  const chips = chipOptions(NON_BUSINESS_ORG_TYPES, organizations.map((o) => o.org_type)).map((v) => ({
    value: v,
    label: orgFormT(locale, orgTypeKey(v)),
  }))
  const countText =
    !loading && !loadError && d.filtering
      ? formatMessage(communityT(locale, 'organizationCount'), { n: d.settledCount, total: organizations.length })
      : ''

  return (
    <div lang={locale} dir={dir(locale)} className="h-full overflow-y-auto p-1">
      <div className="mx-auto max-w-2xl space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-org/10 text-org">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-stone-800">{orgsT(locale, 'title')}</h2>
            <p className="text-xs text-stone-500">{orgsT(locale, 'subtitle')}</p>
          </div>
          {canCreateOrganizations(tier) && (
            <a
              href="/moderation?tab=organizations&org=new"
              lang={locale}
              dir={dir(locale)}
              data-control="add-org"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-medium text-white hover:bg-brand-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {orgFormT(locale, 'addOrganization')}
            </a>
          )}
        </div>

        <SectionSearch
          inputId="organizations-search"
          label={communityT(locale, 'searchOrganizations')}
          placeholder={communityT(locale, 'searchPlaceholder')}
          value={d.query}
          onChange={d.setQuery}
          onFocus={d.openChips}
        >
          {d.chipsOpen && chips.length > 0 && (
            <CategoryChips
              label={communityT(locale, 'orgType')}
              allLabel={communityT(locale, 'all')}
              options={chips}
              value={d.category}
              onChange={d.onCategoryChange}
              locale={locale}
            />
          )}
        </SectionSearch>
        {/* The count is announced once typing pauses; the visible copy is not read twice. */}
        <p role="status" aria-live="polite" className="sr-only" data-testid="organizations-result-count">
          {countText}
        </p>
        {countText && (
          <p aria-hidden="true" className="text-sm text-stone-700">
            {countText}
          </p>
        )}

        {/* Showcase list */}
        {loading ? (
          <div role="status" className="flex items-center justify-center py-10 text-stone-600">
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            <span className="sr-only">{feedChromeT(locale, 'loadingMore')}</span>
          </div>
        ) : loadError ? (
          <div role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
            {orgsT(locale, 'loadFailed')}
          </div>
        ) : sorted.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 py-10 text-center text-sm text-stone-500">
            {orgsT(locale, 'empty')}
          </div>
        ) : d.shown.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 py-10 text-center text-sm text-stone-600">
            {communityT(locale, 'noMatchOrganizations')}
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {d.shown.map((o) => {
              const label = labelFor(o)
              const addr = [o.city, o.state].filter(Boolean).join(', ')
              const fullAddr = [o.address, o.city, o.state, o.zip_code].filter(Boolean).join(', ')
              const expanded = d.expandedId === o.id
              return (
                <li key={o.id} className={`flex flex-col gap-1 ${expanded ? 'md:col-span-2' : ''}`}>
                  <DirectoryTile
                    name={o.name}
                    openHref={`/s/organization/${o.id}`}
                    phone={o.phone}
                    website={o.website}
                    locale={locale}
                    expanded={expanded}
                    onExpandedChange={(open, source) => d.onExpandedChange(open ? o.id : null, source)}
                    avatar={<div className={`${TILE_MEDIA_INITIAL_CLASS} bg-org`}>{o.name.trim().charAt(0) || <Building2 className="h-4 w-4" />}</div>}
                    facts={
                      <>
                        <span className="rounded-full bg-org/10 px-2 py-0.5 font-medium text-org forced-colors:border">
                          {orgFormT(locale, orgTypeKey(o.org_type))}
                        </span>
                        {addr && (
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            <span lang="" dir="auto">{addr}</span>
                          </span>
                        )}
                        {label && <span>{label}</span>}
                      </>
                    }
                    description={o.description}
                    details={
                      <>
                        {fullAddr && fullAddr !== addr && (
                          <p className="flex items-start gap-1.5 text-sm text-stone-800">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span lang="" dir="auto">{fullAddr}</span>
                          </p>
                        )}
                        {o.email && (
                          <TileLink
                            href={`mailto:${o.email}`}
                            control="email"
                            label={shareT(locale, 'email')}
                            itemName={o.name}
                            icon={<Mail className="h-4 w-4 shrink-0" aria-hidden="true" />}
                          />
                        )}
                      </>
                    }
                  />
                  {/* Admins only: platform admins, and admins of this organization. A sibling of the row
                      link, never inside it: an <a> may not contain another <a>. */}
                  <ClientAdminEditLink
                    target={{ kind: 'organization', id: o.id }}
                    itemName={o.name}
                    source="organizations_row"
                    locale={locale}
                    lang={locale}
                    dir={dir(locale)}
                    className={`${ADMIN_EDIT_LINK_CLASS} self-end`}
                  />
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
