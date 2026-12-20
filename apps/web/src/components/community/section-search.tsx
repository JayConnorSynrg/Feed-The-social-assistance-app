'use client'

// components/community/section-search.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// A section's search field (docs/design/mobile/sections D): a <search> landmark with a labelled
// type=search input (enterkeyhint=search, no autocomplete or spellcheck). It filters the loaded list
// on the client; focusing it expands the area below it (the category chips), which stays open.

import { Search } from 'lucide-react'

export function SectionSearch({
  label,
  placeholder,
  value,
  onChange,
  onFocus,
  inputId,
  children,
}: {
  /** The input's accessible name. */
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  onFocus?: () => void
  inputId: string
  /** What the field expands to show (chips), rendered under it. */
  children?: React.ReactNode
}) {
  return (
    <search className="flex flex-col gap-3">
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-600" aria-hidden="true" />
        <input
          id={inputId}
          type="search"
          data-control="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onFocus={onFocus}
          onKeyDown={(e) => {
            // Filtering is live; Enter only closes the phone keyboard.
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.blur()
            }
          }}
          className="min-h-11 w-full rounded-xl border border-stone-300 bg-white ps-9 pe-3 text-base text-stone-900 placeholder:text-stone-500 focus:border-lime-600 focus:outline-hidden focus:ring-2 focus:ring-lime-200"
        />
      </div>
      {children}
    </search>
  )
}
