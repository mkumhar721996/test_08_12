export type Role = 'hr_admin' | 'payroll_admin' | 'employee'

const ROLES: Role[] = ['hr_admin', 'payroll_admin', 'employee']
const TOKEN_KEY = 'access_token'

export interface Session {
  role: Role | null
}

export function getAccessToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY)
}

/** Reads the role claim from the Okta access token. The API still validates the token; this only shapes the UI. */
export function roleFromToken(token: string | null): Role | null {
  if (!token) return null
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    const roles: unknown[] = Array.isArray(payload.roles) ? payload.roles : []
    return ROLES.find((r) => roles.includes(r)) ?? null
  } catch {
    return null
  }
}

export function useSession(): Session {
  return { role: roleFromToken(getAccessToken()) }
}
