import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  DEPARTMENTS_REPOSITORY,
  Department,
  DepartmentHasEmployeesError,
  DepartmentsRepository,
  DuplicateNameError,
} from './departments.repository';

const key = (name: string) => name.toLowerCase();

@Injectable()
export class DepartmentsService {
  constructor(@Inject(DEPARTMENTS_REPOSITORY) private readonly repo: DepartmentsRepository) {}

  async list(): Promise<Department[]> {
    const rows = await this.repo.list();
    return rows.sort((a, b) => key(a.name).localeCompare(key(b.name)));
  }

  async create(rawName: unknown): Promise<Department> {
    const name = this.cleanName(rawName);
    await this.assertUnique(name);
    try {
      return await this.repo.create(name);
    } catch (e) {
      throw this.mapDuplicate(e, name);
    }
  }

  async rename(id: string, rawName: unknown): Promise<Department> {
    const name = this.cleanName(rawName);
    await this.assertUnique(name, id);
    try {
      const renamed = await this.repo.rename(id, name);
      if (!renamed) throw this.notFound();
      return renamed;
    } catch (e) {
      throw this.mapDuplicate(e, name);
    }
  }

  async remove(id: string): Promise<void> {
    const dept = (await this.repo.list()).find((d) => d.id === id);
    if (!dept) throw this.notFound();
    if (dept.employeeCount > 0) throw this.hasEmployees();
    try {
      if (!(await this.repo.remove(id))) throw this.notFound();
    } catch (e) {
      throw e instanceof DepartmentHasEmployeesError ? this.hasEmployees() : e;
    }
  }

  private hasEmployees(): ConflictException {
    return new ConflictException({
      code: 'has_employees',
      message: 'A department with employees can’t be deleted.',
    });
  }

  private cleanName(raw: unknown): string {
    const name = typeof raw === 'string' ? raw.trim() : '';
    if (!name) {
      throw new BadRequestException({
        field: 'name',
        code: 'blank',
        message: 'Enter a department name. A department can’t be added without one.',
      });
    }
    return name;
  }

  private async assertUnique(name: string, exceptId?: string): Promise<void> {
    const clash = (await this.repo.list()).find((d) => d.id !== exceptId && key(d.name) === key(name));
    if (clash) throw this.duplicate(name);
  }

  private mapDuplicate(e: unknown, name: string): unknown {
    return e instanceof DuplicateNameError ? this.duplicate(name) : e;
  }

  private duplicate(name: string): ConflictException {
    return new ConflictException({
      field: 'name',
      code: 'duplicate',
      message: `A department named “${name}” already exists.`,
    });
  }

  private notFound(): NotFoundException {
    return new NotFoundException({ code: 'not_found', message: 'Department not found.' });
  }
}
