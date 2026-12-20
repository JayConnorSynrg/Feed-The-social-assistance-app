// apps/web/src/lib/panel-access.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Documents & Forms gate (owner ruling 2026-12-19): only a signed-in member whose
// profiles.user_role is 'seeking' or 'both'. Each viewer kind, plus the two "not known yet" states.
import { describe, it, expect } from 'vitest'
import { documentsAccess, type DocumentsAccessInput } from './panel-access'

const member = (userRole: string | null, profileSettled = true): DocumentsAccessInput => ({
  loading: false, isAuthenticated: true, isAnonymous: false, profileSettled, userRole,
})

describe('documentsAccess', () => {
  it.each([
    ['seeking member', member('seeking'), 'allowed'],
    ['both member', member('both'), 'allowed'],
    ['providing member', member('providing'), 'denied'],
    ['facilitator member', member('facilitator'), 'denied'],
    ['member whose profile read failed (no role)', member(null), 'denied'],
    ['member whose profile is still loading', member(null, false), 'pending'],
    ['anonymous guest (even with a seeking row)', { ...member('seeking'), isAnonymous: true }, 'denied'],
    ['logged-out visitor', { loading: false, isAuthenticated: false, isAnonymous: false, profileSettled: false, userRole: undefined }, 'denied'],
    ['auth still loading', { loading: true, isAuthenticated: false, isAnonymous: false, profileSettled: false, userRole: undefined }, 'pending'],
  ] as const)('%s → %s', (_name, input, expected) => {
    expect(documentsAccess(input)).toBe(expected)
  })

  it('the shell-only client roles never open it', () => {
    for (const r of ['recipient', 'agency', 'program', 'admin', 'donor', 'volunteer']) {
      expect(documentsAccess(member(r))).toBe('denied')
    }
  })
})
