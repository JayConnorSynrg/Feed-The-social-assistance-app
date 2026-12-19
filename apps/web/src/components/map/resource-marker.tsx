'use client'

import { useCallback } from 'react'
import { Marker, Popup } from 'react-map-gl/mapbox'
import { MapPin, Phone, Globe, Clock, Navigation, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { openDirections, formatAddress } from '@/lib/directions'
import { getCategoryHex } from '@/lib/resource-categories'
import { isApproximateGeocode } from '@/lib/geocode-accuracy'
import { MARKER_BUTTON_FOCUS, MarkerPopupDialog, markerA11yRef, useMarkerPopup } from './marker-popup'
import { ClientAdminEditLink } from '@/components/admin/client-admin-edit-link'
import { dir, type Locale } from '@/lib/i18n'

interface Resource {
  id: string
  name: string
  description?: string | null
  category: string
  address_line1?: string | null
  city?: string | null
  state?: string | null
  phone?: string | null
  website?: string | null
  hours_of_operation?: Record<string, string> | null
  latitude: number
  longitude: number
  is_volunteer_resource?: boolean
  geocode_accuracy?: string | null
}

interface ResourceMarkerProps {
  resource: Resource
  onClick?: (resource: Resource) => void
  /** A followed map deep link landed on this pin: open its popup. */
  focused?: boolean
  /** The members' map: the popup offers admins "Edit in admin". Off for the admin tabs' own maps
   *  (the Approve tab plots pending resources, which the Manage tab does not edit). */
  adminEdit?: boolean
  /** Language of the "Edit in admin" link (the viewer's profile locale). */
  locale?: Locale
  /** Phones: the map panel shows this resource in its bottom sheet, so the popup never opens. */
  detailsInSheet?: boolean
  /** With detailsInSheet: the sheet is showing this resource (drives aria-expanded). */
  sheetOpen?: boolean
}

export function ResourceMarker({ resource, onClick, focused, adminEdit = false, locale = 'en', detailsInSheet = false, sheetOpen = false }: ResourceMarkerProps) {
  // Opened by a click, or by a followed map deep link landing on this pin (#map?focus=…). On phones
  // the details open in the map panel's sheet instead.
  const { open: popupOpen, setOpen: setShowPopup, triggerRef, titleId, close: closePopup, onPopupOpen } = useMarkerPopup(
    focused && !detailsInSheet
  )
  const showPopup = popupOpen && !detailsInSheet

  const color = getCategoryHex(resource.category)
  const isApproximate = isApproximateGeocode(resource.geocode_accuracy)

  const handleClick = useCallback(() => {
    if (!detailsInSheet) setShowPopup(true)
    onClick?.(resource)
  }, [resource, onClick, setShowPopup, detailsInSheet])

  const handleDirections = useCallback(() => {
    openDirections({
      latitude: resource.latitude,
      longitude: resource.longitude,
      address: formatAddress(resource),
      label: resource.name,
    })
  }, [resource])

  const formatCategory = (category: string) => {
    return category
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
  }

  return (
    <>
      <Marker ref={markerA11yRef}
        longitude={resource.longitude}
        latitude={resource.latitude}
        anchor="bottom"
        onClick={handleClick}
      >
        <button
          type="button"
          ref={triggerRef}
          data-marker-kind="resource"
          data-resource-id={resource.id}
          className={`block cursor-pointer rounded-full transition-transform hover:scale-110 ${MARKER_BUTTON_FOCUS}`}
          style={{ color }}
          aria-label={isApproximate ? `${resource.name} (approximate location)` : resource.name}
          aria-haspopup="dialog"
          aria-expanded={detailsInSheet ? sheetOpen : showPopup}
          title={isApproximate ? 'Approximate location' : undefined}
        >
          <MapPin
            className="h-8 w-8 drop-shadow-md"
            fill={isApproximate ? 'none' : color}
            strokeWidth={isApproximate ? 2.5 : 2}
            aria-hidden="true"
          />
        </button>
      </Marker>

      {showPopup && (
        <Popup
          longitude={resource.longitude}
          latitude={resource.latitude}
          anchor="bottom"
          onClose={closePopup}
          onOpen={onPopupOpen}
          focusAfterOpen={false}
          closeButton={false}
          closeOnClick={false}
          offset={40}
          maxWidth="320px"
        >
          <MarkerPopupDialog titleId={titleId} onClose={closePopup}>
          <Card className="border-0 shadow-none">
            <CardHeader className="pb-2 pt-0 px-0">
              <div className="flex items-center gap-1.5 mb-1">
                <div
                  className="inline-block px-2 py-0.5 rounded text-xs font-medium text-white w-fit"
                  style={{ backgroundColor: color }}
                >
                  {formatCategory(resource.category)}
                </div>
                {isApproximate && (
                  <div className="inline-block px-2 py-0.5 rounded text-xs font-medium text-stone-600 bg-stone-100 border border-stone-300 w-fit">
                    Approximate location
                  </div>
                )}
              </div>
              <CardTitle id={titleId} className="text-base">{resource.name}</CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-0 space-y-2">
              {resource.description && (
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {resource.description}
                </p>
              )}

              {resource.address_line1 && (
                <div className="flex items-start gap-2 text-sm">
                  <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                  <span>
                    {resource.address_line1}
                    {resource.city && `, ${resource.city}`}
                    {resource.state && `, ${resource.state}`}
                  </span>
                </div>
              )}

              {resource.phone && (
                <div className="flex items-center gap-2 text-sm">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <a href={`tel:${resource.phone}`} className="hover:underline">
                    {resource.phone}
                  </a>
                </div>
              )}

              {resource.website && (
                <div className="flex items-center gap-2 text-sm">
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  <a
                    href={resource.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline truncate"
                  >
                    {new URL(resource.website).hostname}
                  </a>
                </div>
              )}

              {resource.hours_of_operation && (
                <div className="flex items-start gap-2 text-sm">
                  <Clock className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                  <span className="text-muted-foreground">See hours</span>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button size="sm" variant="outline" className="flex-1" onClick={handleDirections}>
                  <Navigation className="h-3 w-3 mr-1" />
                  Directions
                </Button>
                {resource.website && (
                  <Button size="sm" variant="outline" asChild>
                    <a href={resource.website} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </Button>
                )}
              </div>
              {/* Admins only (renders nothing for anyone else); inside the dialog, so Tab reaches it
                  and Escape still closes the popup. */}
              {adminEdit && (
                <ClientAdminEditLink
                  target={{ kind: 'resource', id: resource.id }}
                  itemName={resource.name}
                  source="map_popup"
                  locale={locale}
                  lang={locale}
                  dir={dir(locale)}
                />
              )}
            </CardContent>
          </Card>
          </MarkerPopupDialog>
        </Popup>
      )}
    </>
  )
}

export type { Resource }
