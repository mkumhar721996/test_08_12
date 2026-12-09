import { readFileSync } from 'fs';
import { join } from 'path';
import { Pool } from 'pg';
import { withTenant } from '../database/tenant-context';
import { DuplicateEmailError } from './employees.repository';
import { PostgresEmployeesRepository } from './postgres-employees.repository';

const url = process.env.TEST_DATABASE_URL;
const describeDb = url ? describe : describe.skip;

describeDb('PostgresEmployeesRepository (needs TEST_DATABASE_URL)', () => {
  let pool: Pool;
  let repo: PostgresEmployeesRepository;
  let deptA: string;

  beforeAll(async () => {
    pool = new Pool({ connectionString: url });
    const sql = readFileSync(join(__dirname, '../../migrations/001_employee_records.sql'), 'utf8');
    await pool.query('drop table if exists employee_changes, employees, departments cascade');
    await pool.query(sql.split('-- ==== down ====')[0]);
    repo = new PostgresEmployeesRepository(pool);
    const { rows } = await pool.query(
      "insert into departments (tenant_id, name) values ('A', 'Engineering') returning id",
    );
    deptA = rows[0].id;
  });

  afterAll(() => pool.end());

  const person = (email: string) => ({
    fullName: 'Priya Nair',
    workEmail: email,
    jobTitle: 'Engineer',
    employmentType: 'full_time' as const,
    startDate: '2021-06-01',
    departmentId: deptA,
    managerId: null,
    oktaUserId: null,
    salary: null,
    bankAccount: null,
    taxId: null,
  });

  it('hides a tenant A row from tenant B (RLS)', async () => {
    await repo.create('A', person('rls@example.com'));
    expect(await repo.list('A', {})).toHaveLength(1);
    expect(await repo.list('B', {})).toHaveLength(0);
    await withTenant(pool, 'B', async (c) => {
      expect((await c.query('select * from employees')).rowCount).toBe(0);
    });
  });

  it('rejects a duplicate email regardless of case', async () => {
    await repo.create('A', person('dup@example.com'));
    await expect(repo.create('A', person('DUP@example.com'))).rejects.toBeInstanceOf(DuplicateEmailError);
  });

  it('writes history in the same transaction as the update', async () => {
    const created = await repo.create('A', person('hist@example.com'));
    const { rows } = await pool.query(
      "insert into departments (tenant_id, name) values ('A', 'Sales') returning id",
    );
    await repo.update(
      'A',
      created.id,
      { departmentId: rows[0].id },
      [{ field: 'department', previousValue: 'Engineering', newValue: 'Sales' }],
      'okta-hr',
    );
    expect((await repo.findById('A', created.id))!.departmentName).toBe('Sales');
    expect(await repo.history('A', created.id)).toEqual([
      expect.objectContaining({ field: 'department', previousValue: 'Engineering', changedBy: 'okta-hr' }),
    ]);
  });
});
