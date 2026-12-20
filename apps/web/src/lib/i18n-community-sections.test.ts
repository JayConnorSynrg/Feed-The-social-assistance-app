// apps/web/src/lib/i18n-community-sections.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The community sections' chrome: every key in all 14 locales, non-empty, the {placeholders} of
// English kept, and the "Check in" wording family (checkinHere reworded from "I'm here").

import { describe, it, expect } from 'vitest'
import { communityMessages, communityT } from './i18n-community-sections'
import { eventFormT } from './i18n-event-forms'
import { messages, type Locale } from './i18n'

const LOCALES = Object.keys(messages) as Locale[]
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()

describe('communityMessages', () => {
  it('has all 14 locales', () => {
    expect(LOCALES).toHaveLength(14)
    expect(Object.keys(communityMessages).sort()).toEqual([...LOCALES].sort())
  })
  it.each(LOCALES)('%s: every key, non-empty, same placeholders as English', (locale) => {
    const en = communityMessages.en
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      const v = communityMessages[locale][key]
      expect(v, `${locale}.${key}`).toBeTruthy()
      expect(holes(v), `${locale}.${key}`).toEqual(holes(en[key]))
    }
  })
  it('falls back to English', () => {
    expect(communityT('en', 'hideDetails')).toBe('Hide details')
  })
  it('the in-window action reads "Check in" (owner ruling), "Check in early" unchanged', () => {
    expect(eventFormT('en', 'checkinHere')).toBe('Check in')
    expect(eventFormT('en', 'checkinEarly')).toBe('Check in early')
    for (const locale of LOCALES) expect(eventFormT(locale, 'checkinHere')).not.toMatch(/I'm here|Ya llegué|أنا هنا|Kuv tuaj txog lawm/)
  })
})
