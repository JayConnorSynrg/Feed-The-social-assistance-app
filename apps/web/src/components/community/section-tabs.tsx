'use client'

// components/community/section-tabs.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// A community section's tab list (Events: Search / Calendar — docs/design/mobile/sections D).
// W3C APG tabs with automatic activation: one tab stop (only the selected tab has tabIndex 0);
// ArrowLeft / ArrowRight follow the reading direction, Home / End jump (feed-chrome's
// nextTabIndex, shared with the feed's other tab lists). Both panels stay in the DOM; the
// inactive one is `hidden` (tabPanelProps).

import { useRef, type ReactNode } from 'react'
import type { Locale } from '@/lib/i18n'
import { nextTabIndex } from '@/components/feed/feed-chrome'

export interface SectionTab<T extends string> {
  id: T
  label: string
  icon?: ReactNode
}

export function tabId(prefix: string, id: string): string {
  return `${prefix}-tab-${id}`
}

export function panelId(prefix: string, id: string): string {
  return `${prefix}-panel-${id}`
}

/** The props of the panel a tab controls. */
export function tabPanelProps(prefix: string, id: string, selected: boolean) {
  return { role: 'tabpanel' as const, id: panelId(prefix, id), 'aria-labelledby': tabId(prefix, id), hidden: !selected }
}

export function SectionTabs<T extends string>({
  tabs,
  selected,
  onSelect,
  locale,
  idPrefix,
  label,
}: {
  tabs: ReadonlyArray<SectionTab<T>>
  selected: T
  onSelect: (id: T) => void
  locale: Locale
  idPrefix: string
  /** The tab list's accessible name. */
  label: string
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = Math.max(0, tabs.findIndex((t) => t.id === selected))
  return (
    <div
      role="tablist"
      aria-label={label}
      className="grid border-b border-stone-200"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      onKeyDown={(e) => {
        const next = nextTabIndex(e.key, current, tabs.length, locale)
        if (next === null) return
        e.preventDefault()
        onSelect(tabs[next].id)
        refs.current[next]?.focus()
      }}
    >
      {tabs.map((tab, i) => {
        const isSelected = tab.id === selected
        return (
          <button
            key={tab.id}
            ref={(node) => {
              refs.current[i] = node
            }}
            type="button"
            role="tab"
            id={tabId(idPrefix, tab.id)}
            aria-selected={isSelected}
            aria-controls={panelId(idPrefix, tab.id)}
            tabIndex={isSelected ? 0 : -1}
            data-control={`tab-${tab.id}`}
            onClick={() => onSelect(tab.id)}
            className={`flex min-h-11 items-center justify-center gap-2 px-3 text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lime-700 ${
              // The underline is an inset shadow: globals.css sets every border colour unlayered.
              // Forced colors drop shadows, so the selected tab is underlined there instead.
              isSelected ? 'text-[#4a5d23] shadow-[inset_0_-2px_0_0_#4a5d23] forced-colors:underline forced-colors:decoration-2 forced-colors:underline-offset-4' : 'text-stone-700 hover:text-stone-900'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
