export const ROLES = ['hr_admin', 'payroll_admin', 'employee'] as const;
export type Role = (typeof ROLES)[number];

export interface AuthUser {
  sub: string;
  tenantId: string;
  roles: Role[];
}

export interface AuthedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthUser;
}
