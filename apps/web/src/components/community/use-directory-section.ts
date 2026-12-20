'use client'

// components/community/use-directory-section.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The search / chip / open-tile state of a list section (Businesses, Organizations, Petitions — docs/
// design/mobile/sections D), the same behaviour Events has (events-panel.tsx): the list filters on
// the client as the member types (useDeferredValue, a cleared search applies at once); the count
// and the one community.section.search row follow the search once typing pauses; the chips appear
// when the search field is first focused; one tile is open at a time. Logs carry buckets and closed
// values only — the typed text never reaches a payload (community-section-log.test.ts).

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { logEvent } from '@/lib/logger'
import { sectionSearchAttrs, type CommunitySection } from '@/lib/community-section-log'
import { ALL_CATEGORIES } from './category-chips'

export type DirectoryExpandSource = 'details' | 'header'

export interface DirectoryRow {
  id: string
  name: string
  description: string | null
  city: string | null
  state: string | null
}

function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()
}

/** Rows whose name, description or place hold the query and whose category is the chosen one.
 *  A row with no category matches only "All". */
export function filterDirectory<R extends DirectoryRow>(
  rows: readonly R[],
  query: string,
  category: string,
  categoryOf: (row: R) => string | null
): R[] {
  const q = fold(query.trim())
  return rows.filter((row) => {
    if (category !== ALL_CATEGORIES && categoryOf(row) !== category) return false
    if (!q) return true
    return [row.name, row.description, row.city, row.state].some((f) => f && fold(f).includes(q))
  })
}

export function useDirectorySection<R extends DirectoryRow>(
  section: Extract<CommunitySection, 'businesses' | 'organizations' | 'petitions'>,
  rows: readonly R[],
  categoryOf: (row: R) => string | null
) {
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const filterQuery = query === '' ? '' : deferredQuery
  const [settledQuery, setSettledQuery] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setSettledQuery(query), query === '' ? 0 : 700)
    return () => clearTimeout(id)
  }, [query])
  const [category, setCategory] = useState<string>(ALL_CATEGORIES)
  const [chipsOpen, setChipsOpen] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  // categoryOf is a module-level function (stable), so it never re-runs the filter by itself.
  const shown = useMemo(() => filterDirectory(rows, filterQuery, category, categoryOf), [rows, filterQuery, category, categoryOf])
  const settledCount = useMemo(
    () => filterDirectory(rows, settledQuery, category, categoryOf).length,
    [rows, settledQuery, category, categoryOf]
  )
  const filtering = settledQuery.trim() !== '' || category !== ALL_CATEGORIES

  // One search row per settled, non-empty search: logged when the settled text changes, not when
  // the list or the chip does (read through a ref).
  const countRef = useRef(settledCount)
  useEffect(() => {
    countRef.current = settledCount
  }, [settledCount])
  useEffect(() => {
    if (settledQuery.trim() === '') return
    logEvent('community.section.search', sectionSearchAttrs(section, settledQuery, countRef.current))
  }, [section, settledQuery])

  const onCategoryChange = useCallback(
    (next: string) => {
      setCategory(next)
      logEvent('community.section.filter', { section, category: next })
    },
    [section]
  )
  const onExpandedChange = useCallback(
    (id: string | null, source: DirectoryExpandSource) => {
      setExpandedId(id)
      if (id) logEvent('community.tile.expand', { section, source })
    },
    [section]
  )
  const openChips = useCallback(() => setChipsOpen(true), [])

  return { query, setQuery, category, onCategoryChange, chipsOpen, openChips, shown, settledCount, filtering, expandedId, onExpandedChange }
}
