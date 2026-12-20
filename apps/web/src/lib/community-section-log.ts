// apps/web/src/lib/community-section-log.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The labels the community sections log (first-party, lib/logger.ts → app_logs; names and keys
// registered in lib/event-registry.ts). Every label is a closed value or a coarse bucket: the
// search row carries the query's LENGTH bucket and the result-count bucket — the typed text never
// enters a payload (community-section-log.test.ts fails if it does).

export type CommunitySection = 'events' | 'businesses' | 'organizations' | 'petitions'

/** 0 | 1-3 | 4+ characters (trimmed). */
export function queryLenBucket(query: string): '0' | '1-3' | '4+' {
  const n = query.trim().length
  return n === 0 ? '0' : n <= 3 ? '1-3' : '4+'
}

/** 0 | 1 | 2-5 | 6+ results. */
export function resultBucket(n: number): '0' | '1' | '2-5' | '6+' {
  return n <= 0 ? '0' : n === 1 ? '1' : n <= 5 ? '2-5' : '6+'
}

/** community.section.search: a settled search (the member stopped typing). */
export function sectionSearchAttrs(section: CommunitySection, query: string, results: number) {
  return { section, query_len_bucket: queryLenBucket(query), result_bucket: resultBucket(results) }
}

/** events.calendar.day: how far ahead the chosen day is, in days (0 | 1-6 | 7-13 | 14+). */
export function dayOffsetBucket(days: number): '0' | '1-6' | '7-13' | '14+' {
  return days <= 0 ? '0' : days < 7 ? '1-6' : days < 14 ? '7-13' : '14+'
}
