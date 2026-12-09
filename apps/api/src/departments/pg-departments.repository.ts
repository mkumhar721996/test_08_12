import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { DbService } from '../db/db.service';
import { Principal } from '../auth/principal';
import {
  Department,
  DepartmentHasEmployeesError,
  DepartmentsRepository,
  DuplicateNameError,
} from './departments.repository';

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';

/** Request-scoped: every query runs for the tenant of the signed-in principal (ADR-0015). */
@Injectable({ scope: Scope.REQUEST })
export class PgDepartmentsRepository implements DepartmentsRepository {
  constructor(
    private readonly db: DbService,
    @Inject(REQUEST) private readonly request: { principal: Principal },
  ) {}

  list(): Promise<Department[]> {
    return this.db.withTenant(this.request.principal.tenantId, async (c) => {
      const { rows } = await c.query(
        `select d.id, d.name, count(e.id)::int as "employeeCount"
           from departments d left join employees e on e.department_id = d.id
          group by d.id order by lower(d.name)`,
      );
      return rows;
    });
  }

  create(name: string): Promise<Department> {
    return this.write(async (c) => {
      const { rows } = await c.query(
        `insert into departments (tenant_id, name)
         values (current_setting('app.tenant_id')::uuid, $1)
         returning id, name, 0 as "employeeCount"`,
        [name],
      );
      return rows[0];
    });
  }

  rename(id: string, name: string): Promise<Department | null> {
    return this.write(async (c) => {
      const { rows } = await c.query(
        `update departments set name = $2 where id = $1
         returning id, name, (select count(*)::int from employees where department_id = $1) as "employeeCount"`,
        [id, name],
      );
      return rows[0] ?? null;
    });
  }

  async remove(id: string): Promise<boolean> {
    try {
      return await this.db.withTenant(this.request.principal.tenantId, async (c) => {
        const result = await c.query('delete from departments where id = $1', [id]);
        return (result.rowCount ?? 0) > 0;
      });
    } catch (e) {
      if ((e as { code?: string }).code === FOREIGN_KEY_VIOLATION) throw new DepartmentHasEmployeesError();
      throw e;
    }
  }

  private async write<T>(fn: Parameters<DbService['withTenant']>[1]): Promise<T> {
    try {
      return (await this.db.withTenant(this.request.principal.tenantId, fn)) as T;
    } catch (e) {
      if ((e as { code?: string }).code === UNIQUE_VIOLATION) throw new DuplicateNameError();
      throw e;
    }
  }
}
