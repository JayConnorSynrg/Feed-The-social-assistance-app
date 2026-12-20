'use client'

// apps/web/src/hooks/use-nearest-resources.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Resource Map's List view: resources nearest first from the viewer's location or chosen place,
// through the existing resources_in_bounds RPC (lib/nearest-resources.ts explains why the
// quadrant split gives the exact order without a DB change).

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { withMetric } from '@/lib/logger'
import type { Resource } from '@/components/map/resource-marker'
import { fetchNearest, type Origin } from '@/lib/nearest-resources'
import { resourceFromRow, type ResourceRow } from './use-viewport-resources'

export type NearestResource = Resource & { distanceKm: number }

export function useNearestResources(origin: Origin | null, enabled = true) {
  const [attempt, setAttempt] = useState(0)
  const lng = origin?.lng
  const lat = origin?.lat
  // Loading is derived: the settled result belongs to an older request key.
  const key = enabled && lng != null && lat != null ? `${lng},${lat},${attempt}` : null
  const [result, setResult] = useState<{ key: string; rows: NearestResource[]; error: Error | null } | null>(null)

  useEffect(() => {
    if (!enabled || lng == null || lat == null) return
    let cancelled = false
    const supabase = createClient()
    fetchNearest<Resource>(
      async (box, limit) => {
        const { data, error: rpcError } = await withMetric(
          'map.resources_in_bounds',
          { category: 'all', limit },
          () =>
            supabase.rpc('resources_in_bounds', { ...box, max_results: limit }) as unknown as Promise<{
              data: ResourceRow[] | null
              error: Error | null
            }>
        )
        if (rpcError) throw rpcError
        return (data ?? []).map(resourceFromRow).filter((r) => r.latitude !== 0 && r.longitude !== 0)
      },
      { lng, lat }
    )
      .then(({ rows }) => { if (!cancelled) setResult({ key: `${lng},${lat},${attempt}`, rows, error: null }) })
      .catch((e: unknown) => {
        if (!cancelled) setResult({ key: `${lng},${lat},${attempt}`, rows: [], error: e instanceof Error ? e : new Error(String(e)) })
      })
    return () => { cancelled = true }
  }, [lng, lat, enabled, attempt])

  const settled = result && result.key === key ? result : null
  return {
    // Only the current place's rows: while a new place loads the old place's rows stay hidden.
    rows: settled?.rows ?? [],
    loading: key !== null && !settled,
    error: settled?.error ?? null,
    retry: () => setAttempt((n) => n + 1) }
}
