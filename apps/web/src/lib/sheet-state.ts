// apps/web/src/lib/sheet-state.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// State machine of the three-state bottom sheet (components/ui/bottom-sheet.tsx): peek / half /
// full, the handle's tap cycle (WCAG 2.5.7 alternative to dragging), where a released drag
// settles, and when a downward pull on the sheet's scrolled list hands over to the sheet.

export type SheetSnap = 'peek' | 'half' | 'full'
export const SHEET_SNAPS: SheetSnap[] = ['peek', 'half', 'full']

/** A release faster than this (px/s) counts as a flick and moves one state in its direction. */
export const FLICK_VELOCITY = 500
/** Movement (px) a pull must make before the sheet takes the gesture from the list. */
export const HANDOFF_SLOP = 8

/** Handle tap: peek → half → full → peek. */
export function nextSnap(snap: SheetSnap): SheetSnap {
  return SHEET_SNAPS[(SHEET_SNAPS.indexOf(snap) + 1) % SHEET_SNAPS.length]
}

/** Visible sheet height (px) for each state in a container `height` px tall. */
export function snapHeights(height: number, peek = 120): Record<SheetSnap, number> {
  return { peek: Math.min(peek, height), half: Math.round(height * 0.5), full: height }
}

/**
 * Where a released drag settles. `visible` is the sheet's visible height at release and
 * `velocityY` the pointer velocity (px/s, positive = downward). The state nearest the release
 * position wins; a flick (|v| > FLICK_VELOCITY) that would stay put moves exactly one state in
 * the flick direction. A fast drag from peek therefore stops at half, never jumps to full.
 */
export function settleSnap(
  heights: Record<SheetSnap, number>,
  start: SheetSnap,
  visible: number,
  velocityY: number
): SheetSnap {
  const nearest = SHEET_SNAPS.reduce((a, k) => (Math.abs(heights[k] - visible) < Math.abs(heights[a] - visible) ? k : a), start)
  if (nearest !== start || Math.abs(velocityY) <= FLICK_VELOCITY) return nearest
  const i = SHEET_SNAPS.indexOf(start) + (velocityY < 0 ? 1 : -1)
  return SHEET_SNAPS[Math.max(0, Math.min(SHEET_SNAPS.length - 1, i))]
}

/**
 * True when a touch on the sheet's list should become a sheet drag: the list is at its top and
 * the finger has moved down past the slop. A pull up, or any pull while the list is scrolled,
 * stays a list scroll.
 */
export function shouldHandOff(scrollTop: number, dy: number): boolean {
  return scrollTop <= 0 && dy > HANDOFF_SLOP
}
