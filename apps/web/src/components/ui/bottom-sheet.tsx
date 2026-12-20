'use client'

// apps/web/src/components/ui/bottom-sheet.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Non-modal three-state bottom sheet (peek / half / full) on the `motion` dependency, the option the
// 2026-12-18 sheet spike chose. It sits inside a positioned parent and covers the bottom of it; the
// content behind stays interactive. Gestures: drag the handle; pull down on the scroll area while it
// is at its top (touch) and the sheet takes the gesture. Tap alternative (WCAG 2.5.7): the handle is
// a button that cycles peek → half → full. Reduced motion changes state instantly. Pull direction is
// vertical only, so RTL does not affect it. State rules live in lib/sheet-state.ts.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { nextSnap, settleSnap, shouldHandOff, snapHeights, type SheetSnap } from '@/lib/sheet-state'

interface BottomSheetProps {
  snap: SheetSnap
  onSnapChange: (snap: SheetSnap, via: 'drag' | 'handle' | 'focus') => void
  /** Accessible name of the sheet region. */
  label: string
  /** Accessible name of the handle button; it names the current state. */
  handleLabel: string
  /** Always-visible header (shown at peek). */
  header?: ReactNode
  children: ReactNode
  peek?: number
}

export function BottomSheet({ snap, onSnapChange, label, handleLabel, header, children, peek = 120 }: BottomSheetProps) {
  const reduce = useReducedMotion()
  const rootRef = useRef<HTMLElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)
  const y = useMotionValue(10_000)
  const heights = snapHeights(height, peek)
  const offset = useCallback((k: SheetSnap) => height - snapHeights(height, peek)[k], [height, peek])

  // Measure the parent (the panel slot), not the window: the sheet lives inside the card.
  useLayoutEffect(() => {
    const parent = rootRef.current?.parentElement
    if (!parent) return
    const measure = () => setHeight(parent.clientHeight)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(parent)
    return () => ro.disconnect()
  }, [])

  // Keyboard focus that entered below full: revealed once the sheet has opened to full. The browser's
  // own focus scroll ran while the row was still under the screen edge and may have moved an
  // ancestor scroller, so the row is brought back into view after the move settles.
  const revealOnSettle = useRef<HTMLElement | null>(null)
  const reveal = () => {
    const el = revealOnSettle.current
    revealOnSettle.current = null
    if (el && el === document.activeElement) el.scrollIntoView({ block: 'nearest' })
  }

  // Follow the controlled state (and a resize) to its offset.
  useEffect(() => {
    if (!height) return
    const target = offset(snap)
    if (reduce) {
      y.set(target)
      requestAnimationFrame(reveal)
    } else {
      void animate(y, target, { type: 'spring', stiffness: 400, damping: 40 }).then(reveal)
    }
  }, [snap, height, offset, reduce, y])

  // One drag routine for the handle (pointer) and the list hand-off (touch).
  const suppressClick = useRef(false)
  const drag = useRef<{ startY: number; startOffset: number; lastY: number; lastT: number; v: number } | null>(null)
  const begin = (clientY: number) => {
    drag.current = { startY: clientY, startOffset: y.get(), lastY: clientY, lastT: performance.now(), v: 0 }
  }
  const move = (clientY: number) => {
    const d = drag.current
    if (!d) return
    const now = performance.now()
    if (now > d.lastT) d.v = ((clientY - d.lastY) / (now - d.lastT)) * 1000
    d.lastY = clientY
    d.lastT = now
    y.set(Math.max(0, Math.min(offset('peek'), d.startOffset + clientY - d.startY)))
  }
  const end = () => {
    const d = drag.current
    if (!d) return
    drag.current = null
    const to = settleSnap(heights, snap, height - y.get(), d.v)
    if (to === snap) animate(y, offset(snap), reduce ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 40 })
    else onSnapChange(to, 'drag')
  }

  // Pull-down hand-off: a non-passive touchmove so the sheet can claim a gesture the browser would
  // otherwise keep as a pan-y scroll (the spike's Chromium gap). Bound once: a re-render during the
  // gesture (list rows arriving) must not reset it, so the latest begin/move/end come from a ref.
  const handlers = useRef({ begin, move, end })
  useLayoutEffect(() => { handlers.current = { begin, move, end } })
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    let startY: number | null = null
    let handed = false
    const onStart = (e: TouchEvent) => { startY = e.touches[0].clientY; handed = false }
    const onMove = (e: TouchEvent) => {
      if (startY == null) return
      const cy = e.touches[0].clientY
      if (!handed && shouldHandOff(el.scrollTop, cy - startY)) { handed = true; handlers.current.begin(cy) }
      if (handed) { e.preventDefault(); handlers.current.move(cy) }
    }
    const onEnd = () => { if (handed) handlers.current.end(); startY = null; handed = false }
    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onEnd)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
  }, [])

  return (
    <motion.section
      ref={rootRef}
      aria-label={label}
      data-testid="map-sheet"
      data-snap={snap}
      className="absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-2xl bg-[#faf9f6] shadow-[0_-4px_16px_rgba(0,0,0,0.15)]"
      style={{ y, height: height || '100%', visibility: height ? 'visible' : 'hidden' }}
    >
      <button
        type="button"
        data-control="sheet-handle"
        aria-label={handleLabel}
        aria-expanded={snap !== 'peek'}
        data-snap={snap}
        className="flex h-11 w-full shrink-0 touch-none items-center justify-center rounded-t-2xl focus-visible:outline focus-visible:outline-3 focus-visible:outline-[#4a5d23]"
        onClick={() => {
          if (suppressClick.current) { suppressClick.current = false; return }
          onSnapChange(nextSnap(snap), 'handle')
        }}
        // A drag's own click is swallowed; a touch drag may never produce one, so the next press
        // (pointer or key) starts fresh and its click cycles the state.
        onKeyDown={() => { suppressClick.current = false }}
        onPointerDown={(e) => {
          suppressClick.current = false
          e.currentTarget.setPointerCapture(e.pointerId)
          begin(e.clientY)
        }}
        onPointerMove={(e) => { if (drag.current && Math.abs(e.clientY - drag.current.startY) > 4) move(e.clientY) }}
        onPointerUp={(e) => {
          // A press that never moved is a tap: the click handler cycles the state.
          if (drag.current && Math.abs(e.clientY - drag.current.startY) <= 4) { drag.current = null; return }
          suppressClick.current = true
          end()
        }}
        onPointerCancel={end}
      >
        <span aria-hidden className="h-1.5 w-10 rounded-full bg-stone-500" />
      </button>
      {header}
      <div
        ref={scrollRef}
        data-testid="map-sheet-scroll"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3"
        // The part of the sheet below the screen at peek/half is padding, so the end of the list or
        // details can still scroll into the visible part without expanding the sheet.
        // Keyboard focus entering the list or details below full opens the sheet to full, so the
        // focused control is never under the screen edge (WCAG 2.4.11).
        onFocus={(e) => {
          if (snap !== 'full' && e.target.matches(':focus-visible')) {
            revealOnSettle.current = e.target
            onSnapChange('full', 'focus')
          }
        }}
        style={{ touchAction: 'pan-y', paddingBottom: `calc(max(1rem, env(safe-area-inset-bottom)) + ${height ? offset(snap) : 0}px)` }}
      >
        {children}
      </div>
    </motion.section>
  )
}
