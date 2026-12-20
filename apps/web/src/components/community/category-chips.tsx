'use client'

// components/community/category-chips.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// A section's category chips (docs/design/mobile/sections D.2): a radio group named "Category",
// exactly one chip checked, "All" first and the default. One tab stop (the checked chip); the
// arrow keys move and select in reading direction, Home / End jump (feed-chrome's nextTabIndex).
// The caller passes only the categories present in its loaded rows (chipOptions), so a chip never
// filters to nothing.

import { useId, useRef } from 'react'
import type { Locale } from '@/lib/i18n'
import { nextTabIndex } from '@/components/feed/feed-chrome'

export const ALL_CATEGORIES = 'all'

/** The chips to show: the vocabulary values present in the rows, in vocabulary order. */
export function chipOptions<V extends string>(vocabulary: readonly V[], present: Iterable<string>): V[] {
  const seen = new Set(present)
  return vocabulary.filter((v) => seen.has(v))
}

export function CategoryChips({
  label,
  allLabel,
  options,
  value,
  onChange,
  locale,
}: {
  /** The group's visible name ("Category"). */
  label: string
  allLabel: string
  options: ReadonlyArray<{ value: string; label: string }>
  /** ALL_CATEGORIES or one option's value. */
  value: string
  onChange: (value: string) => void
  locale: Locale
}) {
  const all = [{ value: ALL_CATEGORIES, label: allLabel }, ...options]
  const labelId = useId()
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = Math.max(0, all.findIndex((o) => o.value === value))
  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-xs font-semibold text-stone-700">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="flex flex-wrap gap-2"
        onKeyDown={(e) => {
          const next = nextTabIndex(e.key, current, all.length, locale)
          if (next === null) return
          e.preventDefault()
          onChange(all[next].value)
          refs.current[next]?.focus()
        }}
      >
        {all.map((o, i) => {
          const checked = o.value === all[current].value
          return (
            <button
              key={o.value}
              ref={(node) => {
                refs.current[i] = node
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              data-control="cat-chip"
              onClick={() => onChange(o.value)}
              className={`min-h-11 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2 ${
                checked ? 'border-[#4a5d23] bg-[#4a5d23] text-white forced-colors:border-[3px] forced-colors:underline forced-colors:decoration-2' : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-50'
              }`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
