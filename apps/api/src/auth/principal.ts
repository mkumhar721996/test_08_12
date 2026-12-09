export type Role = 'hr_admin' | 'payroll_admin';

export interface Principal {
  userId: string;
  tenantId: string;
  role: Role;
}

export const ROLES: readonly Role[] = ['hr_admin', 'payroll_admin'];
