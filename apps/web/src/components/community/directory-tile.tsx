'use client'

// components/community/directory-tile.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// A Businesses / Organizations tile (docs/design/mobile/sections D, B tiles that expand in place):
// the header (photo, name, facts), the action bar right under it — always visible — with Call and
// Website when the row has them, then Details; the expanded region holds the rest and the link to
// the item's own /s page. No control sits inside a link. One tile is open at a time (the caller
// holds which); a tap on the header toggles it and moves focus to Details.

import { useId, useRef, type ReactNode } from 'react'
import { ExternalLink, Globe, Phone } from 'lucide-react'
import type { Locale } from '@/lib/i18n'
import { normalizeUrl } from '@/lib/utils/url'
import { communityT } from '@/lib/i18n-community-sections'
import { shareT } from '@/lib/i18n-share'
import { headerTapToggles, TileActionBar, TileDetailsButton, TileLink } from './tile'
import type { DirectoryExpandSource } from './use-directory-section'

/** The website link's href: the /s pages' own helper (normalizeUrl), kept only when it is a web
 *  address — a stored mailto:/tel: or anything else gives no Website link. */
export function websiteHref(website: string | null | undefined): string | null {
  const href = normalizeUrl(website)
  return href && /^https?:\/\/[^/\s]/i.test(href) ? href : null
}

/** The Call link's href: the stored number's leading `+` (if any) and its digits only, so free
 *  text around it ("(802) 555-0100", "802.555.0100 / ask for Ana") still dials the number on
 *  record. An extension after the number ("x12", "ext. 12") is dropped — the call reaches the
 *  main line and the visible label still shows the stored text. Null (no Call button) when
 *  fewer than 3 digits remain. */
export function telHref(phone: string | null | undefined): string | null {
  const p = phone?.trim()
  if (!p) return null
  const main = p.replace(/(?<=\d)[\s.,;:)\]-]*(?:extension|ext\.?|x)[\s.:#]*\d+[\s\S]*$/i, '')
  const digits = main.replace(/\D/g, '')
  if (digits.length < 3) return null
  return `tel:${/^\+/.test(main) ? '+' : ''}${digits}`
}

/** The leading initial / logo circle's shape (the caller adds its colour). */
export const TILE_MEDIA_INITIAL_CLASS =
  'flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold uppercase text-white'

export function DirectoryTile({
  name,
  openHref,
  phone,
  website,
  locale,
  expanded,
  onExpandedChange,
  cover,
  avatar,
  facts,
  description,
  details,
}: {
  name: string
  /** The item's own public page (/s/business/<id>, /s/organization/<id>). */
  openHref: string
  phone: string | null
  website: string | null
  locale: Locale
  expanded: boolean
  onExpandedChange: (expanded: boolean, source: DirectoryExpandSource) => void
  /** A full-width photo above the header (businesses with a cover), decorative. */
  cover?: ReactNode
  /** The leading logo or initial, decorative. */
  avatar: ReactNode
  /** The facts line(s) under the name (type, open now, place, distance). */
  facts: ReactNode
  description: string | null
  /** The expanded region's content above Open full page. */
  details?: ReactNode
}) {
  const regionId = useId()
  const titleId = useId()
  const detailsRef = useRef<HTMLButtonElement>(null)
  const tel = telHref(phone)
  const web = websiteHref(website)
  const toggle = (source: DirectoryExpandSource) => onExpandedChange(!expanded, source)
  return (
    <article
      aria-labelledby={titleId}
      className={`flex flex-col overflow-hidden rounded-2xl border bg-white/95 shadow-sm ${
        // Open: a lime-700 ring, and a thicker border in Windows forced-colors (shadows are dropped).
        expanded ? 'ring-2 ring-lime-700 forced-colors:border-[3px] md:col-span-2' : 'border-stone-200'
      }`}
    >
      <div
        data-tile-header=""
        onClick={(e) => {
          if (!headerTapToggles(e)) return
          toggle('header')
          detailsRef.current?.focus()
        }}
      >
        {cover}
        <div className="flex gap-3 p-4">
          <div aria-hidden="true">{avatar}</div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
          {/* Written by the business / organization: its own direction, no page language. */}
          <h3 id={titleId} lang="" dir="auto" className="truncate font-semibold text-stone-800">
            {name}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">{facts}</div>
          {description && (
            // Two lines while closed; the whole text when open (shown once, never repeated below).
            <p lang="" dir="auto" className={`text-sm text-stone-700 ${expanded ? '' : 'line-clamp-2'}`}>
              {description}
            </p>
          )}
          </div>
        </div>
      </div>
      <TileActionBar wrap>
        {tel && <TileLink href={tel} control="call" label={shareT(locale, 'call')} itemName={name} icon={<Phone className="h-4 w-4 shrink-0" aria-hidden="true" />} />}
        {web && (
          <TileLink
            href={web}
            control="website"
            external
            label={communityT(locale, 'website')}
            itemName={name}
            icon={<Globe className="h-4 w-4 shrink-0" aria-hidden="true" />}
          />
        )}
        <TileDetailsButton
          ref={detailsRef}
          expanded={expanded}
          controls={regionId}
          label={communityT(locale, expanded ? 'hideDetails' : 'details')}
          itemName={name}
          onToggle={() => toggle('details')}
        />
      </TileActionBar>
      <div id={regionId} hidden={!expanded} className="flex flex-col gap-3 border-t border-stone-200 px-4 py-3">
        {details}
        <TileLink
          href={openHref}
          control="open-page"
          label={communityT(locale, 'openFullPage')}
          itemName={name}
          icon={<ExternalLink className="h-4 w-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />}
        />
      </div>
    </article>
  )
}
