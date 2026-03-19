import type { AuthUser, Role } from '@/types'

type TokenPayload = Record<string, unknown>
type SessionTokens = {
  idToken?: { payload?: TokenPayload }
  accessToken?: { payload?: TokenPayload }
}

function normalizeRole(value: unknown): Role | null {
  if (typeof value !== 'string') return null

  const normalized = value.trim().toLowerCase()
  if (normalized === 'hod' || normalized === 'faculty' || normalized === 'student') {
    return normalized
  }

  return null
}

function roleFromGroups(groups: unknown): Role | null {
  if (!Array.isArray(groups)) return null

  const normalizedGroups = groups
    .filter((g): g is string => typeof g === 'string')
    .map((g) => g.trim().toLowerCase())

  if (normalizedGroups.includes('hod')) return 'hod'
  if (normalizedGroups.includes('faculty')) return 'faculty'
  if (normalizedGroups.includes('student')) return 'student'

  return null
}

export function extractRoleFromTokenPayload(payload: TokenPayload | undefined): Role | null {
  if (!payload) return null

  const groupRole = roleFromGroups(payload['cognito:groups'])
  if (groupRole) return groupRole

  const customRole = normalizeRole(payload['custom:role'])
  if (customRole) return customRole

  return null
}

export function buildAuthUserFromTokenPayload(payload: TokenPayload | undefined): AuthUser | null {
  const role = extractRoleFromTokenPayload(payload)
  if (!payload || !role) return null

  const sub = payload.sub
  const email = payload.email
  const name = payload.name

  if (typeof sub !== 'string' || typeof email !== 'string') return null

  return {
    id: sub,
    email,
    name: typeof name === 'string' && name.length > 0 ? name : email,
    role,
  }
}

export function extractRoleFromSessionTokens(tokens: SessionTokens | undefined): Role | null {
  return (
    extractRoleFromTokenPayload(tokens?.idToken?.payload) ??
    extractRoleFromTokenPayload(tokens?.accessToken?.payload)
  )
}

export function buildAuthUserFromSessionTokens(tokens: SessionTokens | undefined): AuthUser | null {
  const idPayload = tokens?.idToken?.payload
  const accessPayload = tokens?.accessToken?.payload
  const role = extractRoleFromSessionTokens(tokens)
  const profilePayload = idPayload ?? accessPayload

  if (!profilePayload || !role) return null

  const sub = profilePayload.sub
  const email = profilePayload.email
  const name = profilePayload.name

  if (typeof sub !== 'string' || typeof email !== 'string') return null

  return {
    id: sub,
    email,
    name: typeof name === 'string' && name.length > 0 ? name : email,
    role,
  }
}
