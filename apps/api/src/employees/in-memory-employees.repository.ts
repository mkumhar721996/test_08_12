import {
  Department,
  DuplicateEmailError,
  EmployeeChange,
  EmployeeFilter,
  EmployeePatch,
  EmployeeRecord,
  EmployeesRepository,
  NewChange,
  NewEmployee,
} from './employees.repository';

/** In-memory fake of the repository seam, used by service and controller tests. */
export class InMemoryEmployeesRepository extends EmployeesRepository {
  private rows: EmployeeRecord[] = [];
  private changes = new Map<string, EmployeeChange[]>();
  departments: Department[] = [];
  private seq = 1000;

  /** Seeds a row as-is (e.g. a record that has left). */
  seed(row: Partial<EmployeeRecord> & { id: string }): EmployeeRecord {
    const dept = this.departments.find((d) => d.id === row.departmentId);
    const full: EmployeeRecord = {
      employeeNumber: `EMP-${++this.seq}`,
      fullName: 'Someone',
      workEmail: `${row.id}@example.com`,
      jobTitle: 'Engineer',
      employmentType: 'full_time',
      startDate: '2020-01-01',
      endDate: null,
      status: 'active',
      departmentId: dept?.id ?? '',
      departmentName: dept?.name ?? '',
      managerId: null,
      managerName: null,
      oktaUserId: null,
      salary: null,
      bankAccount: null,
      taxId: null,
      ...row,
    };
    this.rows.push(full);
    return this.hydrate(full);
  }

  count(): number {
    return this.rows.length;
  }

  private hydrate(row: EmployeeRecord): EmployeeRecord {
    return {
      ...row,
      departmentName: this.departments.find((d) => d.id === row.departmentId)?.name ?? '',
      managerName: this.rows.find((r) => r.id === row.managerId)?.fullName ?? null,
    };
  }

  async list(_t: string, { department, q }: EmployeeFilter) {
    const term = q?.trim().toLowerCase();
    return this.rows
      .filter((r) => !department || r.departmentId === department)
      .filter(
        (r) =>
          !term ||
          [r.fullName, r.workEmail, r.jobTitle, r.employeeNumber].join(' ').toLowerCase().includes(term),
      )
      .map((r) => this.hydrate(r));
  }

  async findById(_t: string, id: string) {
    const row = this.rows.find((r) => r.id === id);
    return row ? this.hydrate(row) : null;
  }

  async findByOktaUserId(_t: string, oktaUserId: string) {
    const row = this.rows.find((r) => r.oktaUserId === oktaUserId);
    return row ? this.hydrate(row) : null;
  }

  async findByEmail(_t: string, email: string) {
    const row = this.rows.find((r) => r.workEmail.toLowerCase() === email.toLowerCase());
    return row ? this.hydrate(row) : null;
  }

  async create(_t: string, data: NewEmployee) {
    if (await this.findByEmail(_t, data.workEmail)) throw new DuplicateEmailError();
    const row: EmployeeRecord = {
      ...data,
      id: `e${this.rows.length + 1}`,
      employeeNumber: `EMP-${++this.seq}`,
      status: 'active',
      endDate: null,
      departmentName: '',
      managerName: null,
    };
    this.rows.push(row);
    return this.hydrate(row);
  }

  async update(_t: string, id: string, patch: EmployeePatch, changes: NewChange[], changedBy: string) {
    const row = this.rows.find((r) => r.id === id)!;
    Object.assign(row, patch);
    const log = this.changes.get(id) ?? [];
    for (const c of changes) log.unshift({ ...c, changedBy, changedAt: new Date().toISOString() });
    this.changes.set(id, log);
    return this.hydrate(row);
  }

  async history(_t: string, id: string) {
    return this.changes.get(id) ?? [];
  }

  async listDepartments() {
    return this.departments;
  }

  async findDepartment(_t: string, id: string) {
    return this.departments.find((d) => d.id === id) ?? null;
  }
}
