export type EmploymentType = 'full_time' | 'part_time' | 'contract';
export type EmployeeStatus = 'active' | 'left';

export interface EmployeeRecord {
  id: string;
  employeeNumber: string;
  fullName: string;
  workEmail: string;
  jobTitle: string;
  employmentType: EmploymentType;
  startDate: string;
  endDate: string | null;
  status: EmployeeStatus;
  departmentId: string;
  departmentName: string;
  managerId: string | null;
  managerName: string | null;
  oktaUserId: string | null;
  salary: number | null;
  bankAccount: string | null;
  taxId: string | null;
}

export interface Department {
  id: string;
  name: string;
}

export interface EmployeeChange {
  field: 'department' | 'manager';
  previousValue: string | null;
  newValue: string | null;
  changedBy: string;
  changedAt: string;
}

export interface EmployeeFilter {
  department?: string;
  q?: string;
}

export type NewEmployee = Omit<
  EmployeeRecord,
  'id' | 'employeeNumber' | 'departmentName' | 'managerName' | 'status' | 'endDate'
>;

export type EmployeePatch = Partial<NewEmployee>;

export type NewChange = Pick<EmployeeChange, 'field' | 'previousValue' | 'newValue'>;

/** Raised by a repository when the work email already belongs to another record. */
export class DuplicateEmailError extends Error {}

/**
 * Persistence seam for employee records. Every call is scoped to one tenant
 * (ADR-0015); the Nest token is this class itself.
 */
export abstract class EmployeesRepository {
  abstract list(tenantId: string, filter: EmployeeFilter): Promise<EmployeeRecord[]>;
  abstract findById(tenantId: string, id: string): Promise<EmployeeRecord | null>;
  abstract findByOktaUserId(tenantId: string, oktaUserId: string): Promise<EmployeeRecord | null>;
  abstract findByEmail(tenantId: string, email: string): Promise<EmployeeRecord | null>;
  abstract create(tenantId: string, data: NewEmployee): Promise<EmployeeRecord>;
  /** Applies the patch and records `changes` in one transaction. */
  abstract update(
    tenantId: string,
    id: string,
    patch: EmployeePatch,
    changes: NewChange[],
    changedBy: string,
  ): Promise<EmployeeRecord>;
  abstract history(tenantId: string, id: string): Promise<EmployeeChange[]>;
  abstract listDepartments(tenantId: string): Promise<Department[]>;
  abstract findDepartment(tenantId: string, id: string): Promise<Department | null>;
}
