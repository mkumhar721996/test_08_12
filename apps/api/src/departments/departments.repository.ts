export interface Department {
  id: string;
  name: string;
  employeeCount: number;
}

/** Thrown by a repository when the unique (tenant, lower(name)) index rejects a name. */
export class DuplicateNameError extends Error {}

/** Thrown by a repository when the foreign key rejects deleting a department that has employees. */
export class DepartmentHasEmployeesError extends Error {}

export interface DepartmentsRepository {
  list(): Promise<Department[]>;
  create(name: string): Promise<Department>;
  /** Resolves null when the department does not exist. */
  rename(id: string, name: string): Promise<Department | null>;
  /** Resolves false when the department does not exist. */
  remove(id: string): Promise<boolean>;
}

export const DEPARTMENTS_REPOSITORY = Symbol('DEPARTMENTS_REPOSITORY');
