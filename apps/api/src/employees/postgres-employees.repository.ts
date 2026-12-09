import { Inject, Injectable } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { PG_POOL } from '../database/database.module';
import { withTenant } from '../database/tenant-context';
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

const SELECT = `
  select e.id, e.employee_number as "employeeNumber", e.full_name as "fullName",
         e.work_email as "workEmail", e.job_title as "jobTitle",
         e.employment_type as "employmentType", e.start_date as "startDate",
         e.end_date as "endDate", e.status, e.department_id as "departmentId",
         d.name as "departmentName", e.manager_id as "managerId",
         m.full_name as "managerName", e.okta_user_id as "oktaUserId",
         e.salary::float8 as salary, e.bank_account as "bankAccount", e.tax_id as "taxId"
  from employees e
  join departments d on d.id = e.department_id
  left join employees m on m.id = e.manager_id`;

// patch key -> column; keys are a closed set, never user input.
const COLUMNS: Record<keyof EmployeePatch, string> = {
  fullName: 'full_name',
  workEmail: 'work_email',
  jobTitle: 'job_title',
  employmentType: 'employment_type',
  startDate: 'start_date',
  departmentId: 'department_id',
  managerId: 'manager_id',
  oktaUserId: 'okta_user_id',
  salary: 'salary',
  bankAccount: 'bank_account',
  taxId: 'tax_id',
};

// A non-uuid id cannot match a row; checking first avoids a Postgres cast error.
const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const isUniqueViolation = (err: unknown, constraint: string) =>
  (err as { code?: string; constraint?: string }).code === '23505' &&
  (err as { constraint?: string }).constraint === constraint;

/** Postgres implementation; every query runs in a transaction with the tenant set (ADR-0015). */
@Injectable()
export class PostgresEmployeesRepository extends EmployeesRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {
    super();
  }

  async list(tenantId: string, { department, q }: EmployeeFilter): Promise<EmployeeRecord[]> {
    if (department && !isUuid(department)) return [];
    return withTenant(this.pool, tenantId, async (c) => {
      const term = q?.trim();
      const { rows } = await c.query(
        `${SELECT}
         where ($1::uuid is null or e.department_id = $1)
           and ($2::text is null or e.full_name ilike $2 or e.work_email ilike $2
                or e.job_title ilike $2 or e.employee_number ilike $2)
         order by e.full_name`,
        [department ?? null, term ? `%${term.replace(/[\\%_]/g, '\\$&')}%` : null],
      );
      return rows;
    });
  }

  async findById(tenantId: string, id: string): Promise<EmployeeRecord | null> {
    if (!isUuid(id)) return null;
    return this.one(tenantId, 'e.id = $1', id);
  }

  findByOktaUserId(tenantId: string, oktaUserId: string): Promise<EmployeeRecord | null> {
    return this.one(tenantId, 'e.okta_user_id = $1', oktaUserId);
  }

  findByEmail(tenantId: string, email: string): Promise<EmployeeRecord | null> {
    return this.one(tenantId, 'lower(e.work_email) = lower($1)', email);
  }

  async create(tenantId: string, data: NewEmployee): Promise<EmployeeRecord> {
    try {
      return await withTenant(this.pool, tenantId, async (c) => {
        const { rows } = await c.query(
          `insert into employees (tenant_id, employee_number, full_name, work_email, job_title,
             employment_type, start_date, department_id, manager_id, okta_user_id, salary, bank_account, tax_id)
           values ($1,
             'EMP-' || (select coalesce(max(substring(employee_number from 5)::int), 1000) + 1
                        from employees where tenant_id = $1),
             $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
           returning id`,
          [
            tenantId, data.fullName, data.workEmail, data.jobTitle, data.employmentType, data.startDate,
            data.departmentId, data.managerId, data.oktaUserId, data.salary, data.bankAccount, data.taxId,
          ],
        );
        return (await this.fetch(c, rows[0].id))!;
      });
    } catch (err) {
      if (isUniqueViolation(err, 'employees_tenant_email_key')) throw new DuplicateEmailError();
      throw err;
    }
  }

  async update(
    tenantId: string,
    id: string,
    patch: EmployeePatch,
    changes: NewChange[],
    changedBy: string,
  ): Promise<EmployeeRecord> {
    try {
      return await withTenant(this.pool, tenantId, async (c) => {
        const entries = Object.entries(patch) as [keyof EmployeePatch, unknown][];
        if (entries.length) {
          const sets = entries.map(([key], i) => `${COLUMNS[key]} = $${i + 2}`).join(', ');
          await c.query(`update employees set ${sets} where id = $1`, [id, ...entries.map(([, v]) => v)]);
        }
        for (const ch of changes) {
          await c.query(
            `insert into employee_changes (tenant_id, employee_id, field, previous_value, new_value, changed_by)
             values ($1, $2, $3, $4, $5, $6)`,
            [tenantId, id, ch.field, ch.previousValue, ch.newValue, changedBy],
          );
        }
        return (await this.fetch(c, id))!;
      });
    } catch (err) {
      if (isUniqueViolation(err, 'employees_tenant_email_key')) throw new DuplicateEmailError();
      throw err;
    }
  }

  async history(tenantId: string, id: string): Promise<EmployeeChange[]> {
    return withTenant(this.pool, tenantId, async (c) => {
      const { rows } = await c.query(
        `select ch.field, ch.previous_value as "previousValue", ch.new_value as "newValue",
                coalesce(who.full_name, ch.changed_by) as "changedBy",
                to_char(ch.changed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "changedAt"
         from employee_changes ch
         left join employees who on who.okta_user_id = ch.changed_by
         where ch.employee_id = $1
         order by ch.changed_at desc, ch.field`,
        [id],
      );
      return rows;
    });
  }

  async listDepartments(tenantId: string): Promise<Department[]> {
    return withTenant(this.pool, tenantId, async (c) => {
      const { rows } = await c.query('select id, name from departments order by name');
      return rows;
    });
  }

  async findDepartment(tenantId: string, id: string): Promise<Department | null> {
    return withTenant(this.pool, tenantId, async (c) => {
      if (!isUuid(id)) return null;
      const { rows } = await c.query('select id, name from departments where id = $1', [id]);
      return rows[0] ?? null;
    });
  }

  private one(tenantId: string, where: string, value: string): Promise<EmployeeRecord | null> {
    return withTenant(this.pool, tenantId, async (c) => {
      const { rows } = await c.query(`${SELECT} where ${where}`, [value]);
      return rows[0] ?? null;
    });
  }

  private async fetch(c: PoolClient, id: string): Promise<EmployeeRecord | null> {
    const { rows } = await c.query(`${SELECT} where e.id = $1`, [id]);
    return rows[0] ?? null;
  }
}
