import { DepartmentHasEmployeesError, DuplicateNameError, Department, DepartmentsRepository } from './departments.repository';
import { DepartmentsService } from './departments.service';

class FakeRepository implements DepartmentsRepository {
  rows: Department[] = [];
  private seq = 0;
  async list() {
    return this.rows.map((r) => ({ ...r }));
  }
  async create(name: string) {
    if (this.rows.some((r) => r.name.toLowerCase() === name.toLowerCase())) throw new DuplicateNameError();
    const row = { id: `d${++this.seq}`, name, employeeCount: 0 };
    this.rows.push(row);
    return { ...row };
  }
  async rename(id: string, name: string) {
    const row = this.rows.find((r) => r.id === id);
    if (!row) return null;
    if (this.rows.some((r) => r.id !== id && r.name.toLowerCase() === name.toLowerCase())) throw new DuplicateNameError();
    row.name = name;
    return { ...row };
  }
  async remove(id: string) {
    const before = this.rows.length;
    this.rows = this.rows.filter((r) => r.id !== id);
    return this.rows.length < before;
  }
}

describe('DepartmentsService', () => {
  let repo: FakeRepository;
  let service: DepartmentsService;
  beforeEach(() => {
    repo = new FakeRepository();
    service = new DepartmentsService(repo);
  });

  it('adds a department that then appears in the list (AC1)', async () => {
    const created = await service.create('Engineering');
    expect(created.name).toBe('Engineering');
    expect((await service.list()).map((d) => d.name)).toContain('Engineering');
  });

  it('lists departments sorted by name, case-insensitively (AC14)', async () => {
    await service.create('sales');
    await service.create('Finance');
    expect((await service.list()).map((d) => d.name)).toEqual(['Finance', 'sales']);
  });

  it('renames a department (AC2)', async () => {
    const { id } = await service.create('People');
    await service.rename(id, 'People ops');
    expect((await service.list()).find((d) => d.id === id)?.name).toBe('People ops');
  });

  it('has no parent property (AC3, AC4)', async () => {
    const created = await service.create('X');
    expect(created).not.toHaveProperty('parentId');
    expect(await service.rename(created.id, 'Y')).not.toHaveProperty('parentId');
  });

  it('rejects a blank name and adds nothing (AC6, AC7)', async () => {
    await expect(service.create('   ')).rejects.toMatchObject({
      status: 400,
      response: { field: 'name', code: 'blank' },
    });
    expect(await service.list()).toHaveLength(0);
  });

  it('rejects a duplicate name, ignoring case and spacing (AC8, AC9)', async () => {
    await service.create('Finance');
    await expect(service.create(' finance ')).rejects.toMatchObject({
      status: 409,
      response: { field: 'name', code: 'duplicate' },
    });
    expect(await service.list()).toHaveLength(1);
  });

  it('maps a unique-index race to a duplicate error', async () => {
    await service.create('Finance');
    jest.spyOn(repo, 'list').mockResolvedValue([]);
    await expect(service.create('Finance')).rejects.toMatchObject({ status: 409 });
  });

  it('keeps the original name when renaming to an existing one (AC10)', async () => {
    await service.create('X');
    const y = await service.create('Y');
    await expect(service.rename(y.id, 'X')).rejects.toMatchObject({ status: 409 });
    expect((await service.list()).find((d) => d.id === y.id)?.name).toBe('Y');
  });

  it('allows renaming to a different case of its own name', async () => {
    const x = await service.create('Sales');
    await service.rename(x.id, 'SALES');
    expect((await service.list())[0].name).toBe('SALES');
  });

  it('rejects renaming an unknown department with 404', async () => {
    await expect(service.rename('nope', 'A')).rejects.toMatchObject({ status: 404 });
  });

  it('removes a department with no employees (AC13)', async () => {
    const { id } = await service.create('Facilities');
    await service.remove(id);
    expect((await service.list()).some((d) => d.id === id)).toBe(false);
  });

  it('refuses to delete a department with employees (AC12)', async () => {
    const { id } = await service.create('Engineering');
    repo.rows[0].employeeCount = 2;
    await expect(service.remove(id)).rejects.toMatchObject({
      status: 409,
      response: { code: 'has_employees' },
    });
    expect(await service.list()).toHaveLength(1);
  });

  it('maps an employee-added-during-delete race to has_employees', async () => {
    const { id } = await service.create('Engineering');
    jest.spyOn(repo, 'remove').mockRejectedValue(new DepartmentHasEmployeesError());
    await expect(service.remove(id)).rejects.toMatchObject({
      status: 409,
      response: { code: 'has_employees' },
    });
  });

  it('rejects deleting an unknown department with 404', async () => {
    await expect(service.remove('nope')).rejects.toMatchObject({ status: 404 });
  });
});
