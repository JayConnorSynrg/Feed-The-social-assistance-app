// apps/web/src/lib/i18n-shell.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The shell's words (drawer labels, groups, guest banner, Sign out, Home's pinned action) in the
// 14 locales, and feed-shell.tsx shows no English literal in their place.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { messages, type Locale } from './i18n'
import { shellMessages, shellT, type ShellMessages } from './i18n-shell'

const LOCALES = Object.keys(messages) as Locale[]
const EN_KEYS = Object.keys(shellMessages.en).sort()
// Same word in English and the locale by design (loanwords).
const SAME_AS_EN = new Set(['tl.admin'])

describe('shellMessages parity', () => {
  it('covers exactly the 14 locales', () => {
    expect(LOCALES).toHaveLength(14)
    expect(Object.keys(shellMessages).sort()).toEqual([...LOCALES].sort())
  })

  it.each(LOCALES)('%s: same keys, non-empty, translated', (locale) => {
    const dict = shellMessages[locale] as unknown as Record<string, string>
    expect(Object.keys(dict).sort()).toEqual(EN_KEYS)
    for (const key of EN_KEYS as Array<keyof ShellMessages>) {
      expect(dict[key].trim(), `${locale}.${key}`).not.toBe('')
      if (locale !== 'en' && !SAME_AS_EN.has(`${locale}.${key}`)) {
        expect(dict[key], `${locale}.${key} is an English copy`).not.toBe(shellMessages.en[key])
      }
    }
  })

  it('looks up with an English fallback', () => {
    expect(shellT('ar', 'panelDocuments')).toBe('المستندات والنماذج')
    expect(shellT('en', 'signOut')).toBe('Sign out')
  })
})

describe('feed-shell.tsx carries no English shell literal', () => {
  const shell = readFileSync(fileURLToPath(new URL('../components/layout/feed-shell.tsx', import.meta.url)), 'utf8')
  it.each(['Welcome back', 'Sign out', 'Browsing as guest', 'Create free account', 'Impact overview', 'Documents & Forms', 'Get Help Finding Resources'])(
    '%s',
    (literal) => {
      expect(shell).not.toContain(literal)
    },
  )
})
