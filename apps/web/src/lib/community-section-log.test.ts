// apps/web/src/lib/community-section-log.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The typed search text never reaches a logger payload: the search row's builder carries only
// buckets, every logger call in the sections' code passes the query only through that builder,
// and no registered community / events label can hold free text.

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dayOffsetBucket, queryLenBucket, resultBucket, sectionSearchAttrs } from './community-section-log'
import { EVENT_REGISTRY } from './event-registry'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

describe('community.section.search payload', () => {
  it('holds no part of what the member typed', () => {
    for (const q of ['zq', 'zzpantryzz', '  Clínica Ünïcode ', 'ما هذا', 'a'.repeat(200)]) {
      const payload = JSON.stringify(sectionSearchAttrs('events', q, 7))
      expect(payload).not.toContain(q.trim())
      expect(Object.keys(sectionSearchAttrs('events', q, 7)).sort()).toEqual(['query_len_bucket', 'result_bucket', 'section'])
    }
  })
  it('the same for every section', () => {
    for (const section of ['businesses', 'organizations', 'petitions'] as const) {
      expect(JSON.stringify(sectionSearchAttrs(section, 'zzpantryzz', 2))).not.toContain('pantry')
    }
  })
  it('buckets', () => {
    expect(['', 'ab', 'abc', 'abcd'].map(queryLenBucket)).toEqual(['0', '1-3', '1-3', '4+'])
    expect([0, 1, 2, 5, 6].map(resultBucket)).toEqual(['0', '1', '2-5', '2-5', '6+'])
    expect([0, 1, 6, 7, 13, 14].map(dayOffsetBucket)).toEqual(['0', '1-6', '1-6', '7-13', '7-13', '14+'])
  })
})

describe('every logger call in the sections passes the query only through sectionSearchAttrs', () => {
  const files = [
    '../components/panels/events-panel.tsx',
    '../components/feed/event-card.tsx',
    '../components/events/event-checkin-step.tsx',
    '../components/community/section-search.tsx',
    '../components/community/category-chips.tsx',
    '../components/community/section-tabs.tsx',
    '../components/community/tile.tsx',
    '../components/community/directory-tile.tsx',
    '../components/community/use-directory-section.ts',
    '../components/panels/businesses-panel.tsx',
    '../components/panels/organizations-panel.tsx',
    '../components/panels/petitions-panel.tsx',
    '../hooks/use-petitions.ts',
    './business-tile-data.ts',
  ]
  /** The text of each logEvent( / withMetric( / logger.x( call, through its closing parenthesis. */
  const calls = (src: string) => {
    const out: string[] = []
    const re = /\b(logEvent|withMetric|logger\.(debug|info|warn|error))\(/g
    for (let m = re.exec(src); m; m = re.exec(src)) {
      let depth = 0
      let i = m.index + m[0].length - 1
      for (; i < src.length; i++) {
        if (src[i] === '(') depth++
        else if (src[i] === ')' && --depth === 0) break
      }
      out.push(src.slice(m.index, i + 1))
    }
    return out
  }
  it.each(files)('%s', (file) => {
    for (const call of calls(read(file))) {
      const outside = call.replace(/sectionSearchAttrs\([^)]*\)/g, '')
      expect(outside, call).not.toMatch(/\b(query|settledQuery|deferredQuery|filterQuery|value)\b/)
    }
  })
  it('no community / events label key can carry text', () => {
    for (const [name, keys] of Object.entries(EVENT_REGISTRY)) {
      if (!/^(community\.|events\.|business\.tile\.)/.test(name)) continue
      for (const k of keys) expect(k, `${name}.${k}`).not.toMatch(/query$|^q$|text|term/)
    }
  })
})
