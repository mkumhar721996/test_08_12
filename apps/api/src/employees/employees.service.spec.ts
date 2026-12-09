import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { EmployeesService } from './employees.service';
import { InMemoryEmployeesRepository } from './in-memory-employees.repository';

const hr: AuthUser = { sub: 'okta-hr', tenantId: 't1', roles: ['hr_admin'] };
const payroll: AuthUser = { sub: 'okta-pay', tenantId: 't1', roles: ['payroll_admin'] };
const staff = (sub: string): AuthUser => ({ sub, tenantId: 't1', roles: ['employee'] });

const base = {
  fullName: 'Priya Nair',
  workEmail: 'priya.nair@example.com',
  jobTitle: 'Engineer',
  employmentType: 'full_time' as const,
  startDate: '2021-06-01',
  departmentId: 'X',
};

describe('EmployeesService', () => {
  let repo: InMemoryEmployeesRepository;
  let service: EmployeesService;

  beforeEach(() => {
    repo = new InMemoryEmployeesRepository();
    repo.departments = [
      { id: 'X', name: 'Operations' },
      { id: 'Y', name: 'Sales' },
    ];
    repo.seed({ id: 'A', fullName: 'Ann', departmentId: 'X' });
    repo.seed({ id: 'B', fullName: 'Bea', departmentId: 'Y' });
    service = new EmployeesService(repo);
  });

  it('creates with a department and a manager, and with no manager (AC 1, 17)', async () => {
    const created = await service.create(hr, { ...base, managerId: 'A' });
    expect(await repo.findById('t1', created.id)).toMatchObject({ departmentId: 'X', managerId: 'A' });
    const noMgr = await service.create(hr, { ...base, workEmail: 'other@example.com' });
    expect(noMgr.manager).toBeNull();
  });

  it('rejects a missing or unknown department and stores nothing (AC 3)', async () => {
    const before = repo.count();
    await expect(
      service.create(hr, { ...base, departmentId: undefined as unknown as string }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.create(hr, { ...base, departmentId: 'nope' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repo.count()).toBe(before);
  });

  it('shows only the new manager and department after an edit (AC 2, 11, 12)', async () => {
    const { id } = await service.create(hr, { ...base, managerId: 'A' });
    await service.update(hr, id, { managerId: 'B', departmentId: 'Y', jobTitle: 'Lead' });
    const view = await service.get(hr, id);
    expect(view.manager).toEqual({ id: 'B', name: 'Bea' });
    expect(view.department).toEqual({ id: 'Y', name: 'Sales' });
    expect(view.jobTitle).toBe('Lead');
  });

  it('returns a single department and manager object (AC 4, 5)', async () => {
    const { id } = await service.create(hr, { ...base, managerId: 'A' });
    const view = await service.get(hr, id);
    expect(Array.isArray(view.department)).toBe(false);
    expect(Array.isArray(view.manager)).toBe(false);
  });

  it('reports a left record and refuses edits (AC 9, 10)', async () => {
    repo.seed({ id: 'L', status: 'left', endDate: '2025-09-30', jobTitle: 'Account executive', departmentId: 'X' });
    expect((await service.get(hr, 'L')).status).toBe('left');
    await expect(service.update(hr, 'L', { jobTitle: 'x' })).rejects.toBeInstanceOf(ConflictException);
    expect((await repo.findById('t1', 'L'))!.jobTitle).toBe('Account executive');
  });

  it('records previous department and manager as history (AC 13)', async () => {
    const { id } = await service.create(hr, { ...base, managerId: 'A' });
    await service.update(hr, id, { managerId: 'B', departmentId: 'Y' });
    expect(await service.history(hr, id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'department', previousValue: 'Operations', newValue: 'Sales' }),
        expect.objectContaining({ field: 'manager', previousValue: 'Ann', newValue: 'Bea' }),
      ]),
    );
  });

  it('writes no history when department and manager are unchanged', async () => {
    const { id } = await service.create(hr, { ...base, managerId: 'A' });
    await service.update(hr, id, { jobTitle: 'Lead', departmentId: 'X', managerId: 'A' });
    expect(await service.history(hr, id)).toEqual([]);
  });

  it('can clear the manager on edit', async () => {
    const { id } = await service.create(hr, { ...base, managerId: 'A' });
    await service.update(hr, id, { managerId: null });
    expect((await service.get(hr, id)).manager).toBeNull();
  });

  it('rejects a second record for the same email and leaves the first unchanged (AC 15, 16)', async () => {
    const first = await service.create(hr, base);
    const before = await repo.findById('t1', first.id);
    const count = repo.count();
    await expect(service.create(hr, { ...base, jobTitle: 'Other' })).rejects.toMatchObject({
      response: { code: 'duplicate_employee', existingId: first.id },
    });
    expect(await repo.findById('t1', first.id)).toEqual(before);
    expect(repo.count()).toBe(count);
  });

  it('filters by department and searches (AC 21, 22)', async () => {
    await service.create(hr, base);
    expect((await service.list(hr, { department: 'X' })).every((e) => e.department.id === 'X')).toBe(true);
    expect((await service.list(hr, { q: 'priya' })).map((e) => e.fullName)).toEqual(['Priya Nair']);
  });

  it('lists every employee for payroll (AC 20)', async () => {
    expect(await service.list(payroll, {})).toHaveLength(2);
  });

  it('shapes the view by role (AC 24)', async () => {
    const mine = repo.seed({
      id: 'M',
      oktaUserId: 'okta-m',
      salary: 5000,
      bankAccount: '123',
      taxId: '456',
      departmentId: 'X',
    });
    const own = await service.get(staff('okta-m'), mine.id);
    for (const key of ['salary', 'bankAccount', 'taxId', 'workEmail']) expect(own).not.toHaveProperty(key);
    expect(own).toMatchObject({ jobTitle: 'Engineer', employmentType: 'full_time' });
    expect(await service.get(payroll, mine.id)).toMatchObject({ salary: 5000, bankAccount: '123', taxId: '456' });
    expect(await service.get(hr, mine.id)).toMatchObject({ salary: 5000 });
  });

  it("refuses an employee another person's record", async () => {
    await expect(service.get(staff('okta-zzz'), 'A')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
