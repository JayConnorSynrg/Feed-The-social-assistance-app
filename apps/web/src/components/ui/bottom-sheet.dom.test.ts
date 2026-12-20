// @vitest-environment jsdom
// apps/web/src/components/ui/bottom-sheet.dom.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// After a drag on the handle (a touch drag may never fire its own click), the next tap or key
// press on the handle still cycles the sheet.

import { describe, it, expect, vi, beforeAll } from 'vitest'
import { act, createElement as el } from 'react'
import { createRoot } from 'react-dom/client'
import { BottomSheet } from './bottom-sheet'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} } as unknown as typeof ResizeObserver
  window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia
  HTMLElement.prototype.setPointerCapture = () => {}
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 800 })
})

const fire = (t: Element, type: string, clientY: number) =>
  t.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientY }))

async function dragThenPress(press: (h: HTMLElement) => void) {
  const onSnapChange = vi.fn()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => root.render(el(BottomSheet, { snap: 'half', onSnapChange, label: 'Resources', handleLabel: 'Resize', children: null })))
  const h = host.querySelector<HTMLElement>('[data-control="sheet-handle"]')!
  // A touch drag: down, move, up, and no click of its own.
  act(() => { fire(h, 'pointerdown', 400); fire(h, 'pointermove', 300); fire(h, 'pointermove', 250); fire(h, 'pointerup', 250) })
  onSnapChange.mockClear()
  act(() => press(h))
  act(() => root.unmount())
  host.remove()
  return onSnapChange.mock.calls
}

describe('BottomSheet handle after a drag', () => {
  it('the next tap cycles the state', async () => {
    const calls = await dragThenPress((h) => { fire(h, 'pointerdown', 300); fire(h, 'pointerup', 300); fire(h, 'click', 300) })
    expect(calls).toEqual([['full', 'handle']])
  })
  it('the next Enter key press cycles the state', async () => {
    const calls = await dragThenPress((h) => {
      h.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      fire(h, 'click', 0)
    })
    expect(calls).toEqual([['full', 'handle']])
  })
})
