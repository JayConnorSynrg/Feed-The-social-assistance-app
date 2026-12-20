import { describe, expect, it } from 'vitest'
import { approxWeeklyHours, openStatus, parseHours } from './resource-hours'

// Live shapes read 2026-12-19 (resources.hours_of_operation).
const DAY_MAP = {
  monday: '8:00 AM - 6:00 PM', tuesday: '8:00 AM - 6:00 PM', wednesday: '8:00 AM - 6:00 PM',
  thursday: '8:00 AM - 6:00 PM', friday: '8:00 AM - 5:00 PM', saturday: 'Closed', sunday: 'Closed',
}
// 2026-12-21 is a Monday.
const at = (day: number, h: number, m = 0) => new Date(2026, 11, 21 + day, h, m)

describe('parseHours', () => {
  it('reads the day map into seven Monday-first days', () => {
    const w = parseHours(DAY_MAP)!
    expect(w[0]).toEqual([[480, 1080]])
    expect(w[4]).toEqual([[480, 1020]])
    expect(w[5]).toBe('closed')
    expect(parseHours({ monday: '24 hours' })![0]).toBe('all_day')
  })
  it('reads OSM raw rules; unnamed days are closed', () => {
    const w = parseHours({ raw: 'Tu 15:00-17:00, Th 17:00-19:00' })!
    expect(w[1]).toEqual([[900, 1020]])
    expect(w[3]).toEqual([[1020, 1140]])
    expect(w[0]).toBe('closed')
    expect(parseHours({ raw: 'Mo-Th 05:00-20:00; Fr-Sa 05:00-21:00; Su 06:00-19:00' })![6]).toEqual([[360, 1140]])
  })
  it('treats only a whole "off" or "closed" value as a closed day', () => {
    expect(parseHours({ raw: 'Mo-Fr 09:00-17:00; Sa off' })![5]).toBe('closed')
    expect(parseHours({ raw: 'Mo-Fr 09:00-17:00; Su closed' })![6]).toBe('closed')
    // A value that merely starts with "off" or ends with "closed" is not a closed day.
    expect(parseHours({ raw: 'Mo-Fr 09:00-17:00; Sa off-season 10:00-12:00' })).toBeNull()
    expect(parseHours({ raw: 'Mo-Fr 09:00-17:00; Su 10:00-12:00 then closed' })).toBeNull()
  })
  it('gives no schedule for weekly_hours totals or unreadable values (never "weekly_hours: 1508")', () => {
    expect(parseHours({ weekly_hours: '1508' })).toBeNull()
    expect(parseHours(null)).toBeNull()
    expect(parseHours({ raw: 'sunrise-sunset' })).toBeNull()
  })
})

describe('openStatus', () => {
  const w = parseHours(DAY_MAP)
  it('is open inside the hours and closed outside them or on a closed day', () => {
    expect(openStatus(w, at(0, 9))).toBe('open')
    expect(openStatus(w, at(0, 18))).toBe('closed')
    expect(openStatus(w, at(5, 12))).toBe('closed')
  })
  it('is unknown when there is no schedule or no entry for today', () => {
    expect(openStatus(null, at(0, 9))).toBeNull()
    expect(openStatus(parseHours({ monday: '8:00 AM - 5:00 PM' }), at(1, 9))).toBeNull()
  })
  it('carries an overnight range past midnight', () => {
    const night = parseHours({ raw: 'Fr 20:00-02:00' })
    expect(openStatus(night, at(5, 1))).toBe('open')
    expect(openStatus(night, at(5, 3))).toBe('closed')
  })

  it('reads IMLS weekly_hours as annual hours and gives a rounded weekly figure, or nothing', () => {
    expect(approxWeeklyHours({ weekly_hours: '1508' })).toBe(29)
    expect(approxWeeklyHours({ weekly_hours: '3120' })).toBe(60)
    expect(approxWeeklyHours({ weekly_hours: '-1' })).toBeNull()
    expect(approxWeeklyHours({ weekly_hours: 'n/a' })).toBeNull()
    expect(approxWeeklyHours({ weekly_hours: '20' })).toBeNull()
    expect(approxWeeklyHours({ monday: '9:00 AM - 5:00 PM' })).toBeNull()
    expect(approxWeeklyHours(null)).toBeNull()
  })
})
