// components/community/directory-tile.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Directory tiles (Businesses, Organizations): Call / Website appear only when the row has a phone
// / website and are real links (tel:, http(s) in a new tab with no opener) named "<action>, <name>";
// Open full page links to the item's /s page and no control sits inside a link. The filter keeps a
// row with no category under "All" only.

import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DirectoryTile, telHref, websiteHref } from './directory-tile'
import { filterDirectory } from './use-directory-section'
import { ALL_CATEGORIES, chipOptions } from './category-chips'
import { BUSINESS_CATEGORY_VALUES } from '@/lib/business-vocab'

const tile = (over: Partial<Parameters<typeof DirectoryTile>[0]> = {}) =>
  renderToStaticMarkup(
    h(DirectoryTile, {
      name: 'Corner Cafe',
      openHref: '/s/business/b1',
      phone: '802-555-0100',
      website: 'cornercafe.example',
      locale: 'en',
      expanded: false,
      onExpandedChange: () => {},
      avatar: null,
      facts: null,
      description: null,
      ...over,
    })
  )

const anchors = (html: string) => [...html.matchAll(/<a [^>]*>.*?<\/a>/g)].map((m) => m[0])

describe('DirectoryTile', () => {
  it('Call is tel:, Website is https in a new tab with no opener; both named "<action>, <name>"', () => {
    const html = tile()
    const call = anchors(html).find((a) => a.includes('data-control="call"'))!
    const web = anchors(html).find((a) => a.includes('data-control="website"'))!
    expect(call).toContain('href="tel:8025550100"')
    expect(call).toContain('aria-label="Call, Corner Cafe"')
    expect(web).toContain('href="https://cornercafe.example"')
    expect(web).toContain('target="_blank"')
    expect(web).toContain('rel="noopener noreferrer"')
    expect(web).toContain('aria-label="Website, Corner Cafe"')
  })

  it('Details is named exactly "Details, <name>" / "Hide details, <name>" (no space before the comma)', () => {
    expect(tile()).toMatch(/<button[^>]*data-control="tile-details"[^>]*aria-label="Details, Corner Cafe"/)
    expect(tile({ expanded: true })).toMatch(/<button[^>]*data-control="tile-details"[^>]*aria-label="Hide details, Corner Cafe"/)
    expect(tile()).not.toMatch(/sr-only">, /)
  })

  it('no phone, no website: no Call, no Website — Details is the bar', () => {
    const html = tile({ phone: null, website: '  ' })
    expect(html).not.toContain('data-control="call"')
    expect(html).not.toContain('data-control="website"')
    expect(html).toContain('data-control="tile-details"')
  })

  it('Open full page links to the /s page; no link contains another control', () => {
    const html = tile({ expanded: true })
    expect(anchors(html).find((a) => a.includes('data-control="open-page"'))).toContain('href="/s/business/b1"')
    for (const a of anchors(html)) expect(a.slice(2)).not.toMatch(/<(a|button|input|select|textarea)\b/)
    expect(html).toMatch(/aria-expanded="true" aria-controls="([^"]+)"[\s\S]*id="\1"/)
  })

  it('the website href uses the /s pages’ helper and is a web address only', () => {
    expect(websiteHref('example.org')).toBe('https://example.org')
    expect(websiteHref('http://example.org')).toBe('http://example.org')
    expect(websiteHref('javascript:alert(1)')).toBe('https://javascript:alert(1)')
    expect(websiteHref('mailto:a@b.c')).toBeNull()
    expect(websiteHref('tel:123')).toBeNull()
    expect(websiteHref(null)).toBeNull()
    expect(telHref(' ')).toBeNull()
  })

  it('the Call href dials the stored number: leading + and digits only, extension dropped', () => {
    expect(telHref('(802) 555-0100')).toBe('tel:8025550100')
    expect(telHref('+1 802-555-0100')).toBe('tel:+18025550100')
    expect(telHref('(802) 555-0100 x12')).toBe('tel:8025550100')
    expect(telHref('802.555.0100 ext. 7')).toBe('tel:8025550100')
    expect(telHref('802.555.0100 / ask for Ana')).toBe('tel:8025550100')
    expect(telHref('call us')).toBeNull()
    expect(telHref('12')).toBeNull()
  })

  it('a free-text phone keeps its Call button and label; only the href is normalised', () => {
    const call = anchors(tile({ phone: '(802) 555-0100 x12' })).find((a) => a.includes('data-control="call"'))
    expect(call).toContain('href="tel:8025550100"')
    expect(call).toContain('aria-label="Call, Corner Cafe"')
    expect(anchors(tile({ phone: 'call us' })).some((a) => a.includes('data-control="call"'))).toBe(false)
  })
})

describe('filterDirectory and the chips', () => {
  const rows = [
    { id: '1', name: 'Café Ünï', description: null, city: 'Rutland', state: 'VT', cat: null },
    { id: '2', name: 'Bakery', description: 'bread', city: null, state: null, cat: 'food' },
  ]
  const cat = (r: (typeof rows)[number]) => r.cat
  it('a row with no category stays under All only', () => {
    expect(filterDirectory(rows, '', ALL_CATEGORIES, cat).map((r) => r.id)).toEqual(['1', '2'])
    expect(filterDirectory(rows, '', 'food', cat).map((r) => r.id)).toEqual(['2'])
  })
  it('search folds case and accents over name, description and place', () => {
    expect(filterDirectory(rows, 'cafe uni', ALL_CATEGORIES, cat).map((r) => r.id)).toEqual(['1'])
    expect(filterDirectory(rows, 'zq', ALL_CATEGORIES, cat)).toHaveLength(0)
    expect(filterDirectory(rows, 'CAFÉ', ALL_CATEGORIES, cat).map((r) => r.id)).toEqual(['1'])
    expect(filterDirectory(rows, 'rutl', ALL_CATEGORIES, cat).map((r) => r.id)).toEqual(['1'])
    expect(filterDirectory(rows, 'BREAD', ALL_CATEGORIES, cat).map((r) => r.id)).toEqual(['2'])
  })
  it('no loaded category (prod today: both null) gives no chip options', () => {
    expect(chipOptions(BUSINESS_CATEGORY_VALUES, [])).toEqual([])
  })
})
