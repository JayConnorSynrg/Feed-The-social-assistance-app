'use client'

// components/community/tile.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The pieces of a section tile (docs/design/mobile/sections D, "B tiles that expand in place"):
// the action bar under the header (the main action + Details), and Details — the tile's one
// disclosure control (W3C APG disclosure: aria-expanded + aria-controls; its name reads the visible
// label first, then the item: "Details, <title>"). A tap on the header forwards to Details
// (headerTapToggles) — a pointer convenience, not a second focusable control.

import { forwardRef, type MouseEvent, type ReactNode } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

export function TileActionBar({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2 border-t border-stone-200 p-2">{children}</div>
}

/** Does this header click toggle the tile? Not when it selects text, lands on a control or a link,
 *  or comes from a portal (a menu opened from the header is outside its DOM). */
export function headerTapToggles(e: MouseEvent<HTMLElement>): boolean {
  const target = e.target as Element | null
  if (!target || !e.currentTarget.contains(target)) return false
  if (target.closest('a, button, input, select, textarea, label, [role="menu"], [role="menuitem"], [role="dialog"], [role="alertdialog"]')) return false
  const selection = typeof window !== 'undefined' ? window.getSelection() : null
  return !(selection && !selection.isCollapsed && selection.toString().trim() !== '')
}

export const TileDetailsButton = forwardRef<
  HTMLButtonElement,
  { expanded: boolean; controls: string; label: string; itemName: string; onToggle: () => void; wide?: boolean }
>(function TileDetailsButton({ expanded, controls, label, itemName, onToggle, wide = false }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      data-control="tile-details"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={onToggle}
      className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2 ${wide ? 'col-span-2' : ''}`}
    >
      <span>{label}</span>
      <span className="sr-only">, {itemName}</span>
      {expanded ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
    </button>
  )
})
