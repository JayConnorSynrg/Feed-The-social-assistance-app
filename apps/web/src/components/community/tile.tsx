'use client'

// components/community/tile.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The pieces of a section tile (docs/design/mobile/sections D, "B tiles that expand in place"):
// the action bar under the header (the main action + Details), and Details — the tile's one
// disclosure control (W3C APG disclosure: aria-expanded + aria-controls; its name reads the visible
// label first, then the item: "Details, <title>" — tileActionName). A tap on the header forwards to Details
// (headerTapToggles) — a pointer convenience, not a second focusable control.

import { forwardRef, type MouseEvent, type ReactNode } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

export function TileActionBar({ children, wrap = false }: { children: ReactNode; wrap?: boolean }) {
  // wrap: a row of up to three actions (Call · Website · Details) that share the width and wrap
  // onto a second line when a long label does not fit (directory tiles); otherwise two columns.
  return (
    <div className={`${wrap ? 'flex flex-wrap *:min-w-24 *:flex-1' : 'grid grid-cols-2'} gap-2 border-t border-stone-200 p-2`}>
      {children}
    </div>
  )
}

/** A tile action's accessible name: the visible label first, then the item — "Details, <title>".
 *  One string on aria-label: a visually-hidden span (position: absolute) is block-level to the
 *  accessible-name algorithm, which then puts a space before its comma ("Details , <title>"). */
export function tileActionName(label: string, itemName: string): string {
  return `${label}, ${itemName}`
}

const TILE_BUTTON_CLASS =
  'flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2'

/** A tile's link action (Call, Website, Email, Open full page). Its name reads the visible label,
 *  then the item: "Call, <name>". An external link opens in a new tab with no opener. */
export function TileLink({
  href,
  control,
  label,
  itemName,
  icon,
  external = false,
  className = '',
}: {
  href: string
  control: string
  label: string
  itemName: string
  icon?: ReactNode
  external?: boolean
  className?: string
}) {
  return (
    <a
      href={href}
      data-control={control}
      aria-label={tileActionName(label, itemName)}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={`${TILE_BUTTON_CLASS} ${className}`}
    >
      {icon}
      <span>{label}</span>
    </a>
  )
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
      aria-label={tileActionName(label, itemName)}
      onClick={onToggle}
      className={`${TILE_BUTTON_CLASS} ${wide ? 'col-span-2' : ''}`}
    >
      <span>{label}</span>
      {expanded ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
    </button>
  )
})
