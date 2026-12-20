// apps/web/src/lib/business-tile-data.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Businesses tiles' cover photo and hours: one batched read per table for the whole list
// (org_id=in.(…)), each with an explicit limit and an at_cap flag; a failed read leaves only its
// own part empty.

import { describe, it, expect, vi, beforeEach } from 'vitest'

const { metrics } = vi.hoisted(() => ({ metrics: [] as Array<{ op: string; attrs: Record<string, unknown> }> }))
vi.mock('./logger', () => ({
  withMetric: async (op: string, attrs: Record<string, unknown>, fn: () => Promise<unknown>) => {
    try {
      return await fn()
    } finally {
      metrics.push({ op, attrs: { ...attrs } })
    }
  },
}))

import { fetchBusinessTileExtras, latestLoadSetter, TILE_HOURS_LIMIT_PER_ID } from './business-tile-data'

type Call = { table: string; ops: Array<[string, unknown[]]> }
function fakeClient(rows: Record<string, unknown[]>, fail: Record<string, boolean> = {}) {
  const calls: Call[] = []
  const client = {
    from(table: string) {
      const call: Call = { table, ops: [] }
      calls.push(call)
      const q: Record<string, unknown> = {}
      for (const op of ['select', 'in', 'eq', 'order', 'limit']) {
        q[op] = (...args: unknown[]) => {
          call.ops.push([op, args])
          return q
        }
      }
      q.then = (resolve: (v: unknown) => void) =>
        resolve(fail[table] ? { data: null, error: { message: 'boom' } } : { data: rows[table] ?? [], error: null })
      return q
    },
  }
  return { client: client as never, calls }
}

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'

beforeEach(() => {
  metrics.length = 0
})

describe('fetchBusinessTileExtras', () => {
  it('reads each table once for the whole list, by org_id in (…), with an explicit limit', async () => {
    const { client, calls } = fakeClient({
      business_photos: [{ org_id: A, url: 'https://x/a.jpg' }],
      business_hours: [
        { org_id: A, day_of_week: 1, open_time: '09:00', close_time: '17:00' },
        { org_id: C, day_of_week: 2, open_time: '10:00', close_time: '12:00' },
      ],
    })
    const out = await fetchBusinessTileExtras(client, [A, B, C])
    expect(calls.map((c) => c.table).sort()).toEqual(['business_hours', 'business_photos'])
    for (const c of calls) {
      expect(c.ops).toContainEqual(['in', ['org_id', [A, B, C]]])
      expect(c.ops.some(([op]) => op === 'limit')).toBe(true)
    }
    expect(calls.find((c) => c.table === 'business_photos')!.ops).toContainEqual(['eq', ['kind', 'cover']])
    expect(out.get(A)).toEqual({ coverUrl: 'https://x/a.jpg', hours: [{ day_of_week: 1, open_time: '09:00', close_time: '17:00' }] })
    expect(out.get(B)).toBeUndefined()
    expect(out.get(C)?.hours).toHaveLength(1)
    expect(metrics.map((m) => m.op).sort()).toEqual(['business.tile.hours.load', 'business.tile.photos.load'])
    expect(metrics.every((m) => m.attrs.at_cap === false)).toBe(true)
  })

  it('flags a read that filled its limit (at_cap)', async () => {
    const many = Array.from({ length: TILE_HOURS_LIMIT_PER_ID }, (_, i) => ({ org_id: A, day_of_week: i % 7, open_time: '09:00', close_time: '10:00' }))
    const { client } = fakeClient({ business_hours: many })
    await fetchBusinessTileExtras(client, [A])
    expect(metrics.find((m) => m.op === 'business.tile.hours.load')!.attrs).toEqual({ limit: TILE_HOURS_LIMIT_PER_ID, at_cap: true })
  })

  it('a failed hours read keeps the photos', async () => {
    const { client } = fakeClient({ business_photos: [{ org_id: A, url: 'https://x/a.jpg' }] }, { business_hours: true })
    const out = await fetchBusinessTileExtras(client, [A])
    expect(out.get(A)).toEqual({ coverUrl: 'https://x/a.jpg', hours: [] })
  })

  it('no ids: no read', async () => {
    const { client, calls } = fakeClient({})
    await fetchBusinessTileExtras(client, [])
    expect(calls).toHaveLength(0)
  })
})

describe('latestLoadSetter', () => {
  it('an older load resolving after a newer one does not overwrite the newer result', async () => {
    const seq = { current: 0 }
    const applied: string[] = []
    const apply = (v: string) => applied.push(v)
    let resolveOld!: (v: string) => void
    let resolveNew!: (v: string) => void
    const older = new Promise<string>((r) => (resolveOld = r)).then(latestLoadSetter(seq, apply))
    const newer = new Promise<string>((r) => (resolveNew = r)).then(latestLoadSetter(seq, apply))
    resolveNew('new')
    await newer
    resolveOld('old')
    await older
    expect(applied).toEqual(['new'])
  })
})
