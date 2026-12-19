// apps/web/src/lib/panel-access.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Who may open Documents & Forms (owner ruling 2026-12-19): a signed-in member whose
// profiles.user_role is 'seeking' or 'both'. Logged-out visitors, anonymous guests, 'providing'
// and 'facilitator' members may not. The role is the profile row read by the auth provider
// (get_my_profile); the shell's client-only roles decide nothing here.
//
// 'pending' means the answer is not known yet (auth or the profile read is still running): the
// shell shows no Documents entry and renders no Documents content until it settles, so nothing
// appears and then vanishes.

export type DocumentsAccess = 'allowed' | 'denied' | 'pending'

export interface DocumentsAccessInput {
  loading: boolean
  isAuthenticated: boolean
  isAnonymous: boolean
  profileSettled: boolean
  userRole: string | null | undefined
}

const DOCUMENTS_ROLES: ReadonlySet<string> = new Set(['seeking', 'both'])

export function documentsAccess(a: DocumentsAccessInput): DocumentsAccess {
  if (a.loading) return 'pending'
  if (!a.isAuthenticated || a.isAnonymous) return 'denied'
  if (a.userRole && DOCUMENTS_ROLES.has(a.userRole)) return 'allowed'
  if (!a.profileSettled) return 'pending'
  return 'denied'
}

/** Coarse screen-width class for telemetry labels (never a measured width). Same cut points as
 *  the map's own bucket (map-panel.tsx widthBucket), so shell and map rows group alike. */
export function widthBucket(width: number): 'xs' | 'sm' | 'md' | 'lg' {
  if (width < 360) return 'xs'
  if (width < 430) return 'sm'
  if (width < 768) return 'md'
  return 'lg'
}
