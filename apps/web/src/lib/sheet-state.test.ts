import { describe, expect, it } from 'vitest'
import { FLICK_VELOCITY, nextSnap, settleSnap, shouldHandOff, snapHeights } from './sheet-state'

const H = snapHeights(684) // 390x844 phone slot: peek 120, half 342, full 684

describe('sheet state machine', () => {
  it('handle tap cycles peek → half → full → peek', () => {
    expect([nextSnap('peek'), nextSnap('half'), nextSnap('full')]).toEqual(['half', 'full', 'peek'])
  })
  it('a slow release settles on the nearest state', () => {
    expect(settleSnap(H, 'peek', 200, 0)).toBe('peek')
    expect(settleSnap(H, 'peek', 300, 0)).toBe('half')
    expect(settleSnap(H, 'half', 600, 100)).toBe('full')
  })
  it('a fast drag from peek stops at half, never jumps to full', () => {
    expect(settleSnap(H, 'peek', 120 + 184, -3000)).toBe('half')
    expect(settleSnap(H, 'peek', 140, -(FLICK_VELOCITY + 1))).toBe('half')
  })
  it('a flick moves exactly one state; at or under the threshold it does not', () => {
    expect(settleSnap(H, 'full', 650, FLICK_VELOCITY + 1)).toBe('half')
    expect(settleSnap(H, 'full', 650, FLICK_VELOCITY)).toBe('full')
    expect(settleSnap(H, 'peek', 110, 2000)).toBe('peek')
  })
  it('a pull down at the list top hands off to the sheet; a scrolled list or an upward pull does not', () => {
    expect(shouldHandOff(0, 12)).toBe(true)
    expect(shouldHandOff(0, 5)).toBe(false)
    expect(shouldHandOff(40, 30)).toBe(false)
    expect(shouldHandOff(0, -30)).toBe(false)
  })
})
