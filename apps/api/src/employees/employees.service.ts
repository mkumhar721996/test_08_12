import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { EmployeeSummaryView, EmployeeView, toSummaryView, toView } from './employee.views';
import {
  Department,
  DuplicateEmailError,
  EmployeeChange,
  EmployeeFilter,
  EmployeePatch,
  EmployeeRecord,
  EmployeesRepository,
  NewChange,
} from './employees.repository';

@Injectable()
export class EmployeesService {
  constructor(private readonly repo: EmployeesRepository) {}

  async list(user: AuthUser, filter: EmployeeFilter): Promise<EmployeeSummaryView[]> {
    const rows = await this.repo.list(user.tenantId, filter);
    return rows.map(toSummaryView);
  }

  async get(user: AuthUser, id: string): Promise<EmployeeView> {
    const record = await this.mustFind(user, id);
    this.assertCanView(user, record);
    return toView(record, user.roles);
  }

  async me(user: AuthUser): Promise<EmployeeView> {
    const record = await this.repo.findByOktaUserId(user.tenantId, user.sub);
    if (!record) throw new NotFoundException();
    return toView(record, user.roles);
  }

  async history(user: AuthUser, id: string): Promise<EmployeeChange[]> {
    await this.mustFind(user, id);
    return this.repo.history(user.tenantId, id);
  }

  departments(user: AuthUser): Promise<Department[]> {
    return this.repo.listDepartments(user.tenantId);
  }

  async create(user: AuthUser, dto: CreateEmployeeDto): Promise<EmployeeView> {
    await this.requireDepartment(user, dto.departmentId);
    if (dto.managerId) await this.requireManager(user, dto.managerId);
    await this.assertEmailFree(user, dto.workEmail);
    try {
      const created = await this.repo.create(user.tenantId, {
        fullName: dto.fullName,
        workEmail: dto.workEmail,
        jobTitle: dto.jobTitle,
        employmentType: dto.employmentType,
        startDate: dto.startDate,
        departmentId: dto.departmentId,
        managerId: dto.managerId ?? null,
        oktaUserId: null,
        salary: dto.salary ?? null,
        bankAccount: dto.bankAccount ?? null,
        taxId: dto.taxId ?? null,
      });
      return toView(created, user.roles);
    } catch (err) {
      if (err instanceof DuplicateEmailError) await this.assertEmailFree(user, dto.workEmail);
      throw err;
    }
  }

  async update(user: AuthUser, id: string, dto: UpdateEmployeeDto): Promise<EmployeeView> {
    const current = await this.mustFind(user, id);
    if (current.status === 'left') {
      throw new ConflictException({ code: 'record_left', message: 'This record is closed and cannot be edited' });
    }

    const changes: NewChange[] = [];
    const patch: EmployeePatch = {
      fullName: dto.fullName,
      jobTitle: dto.jobTitle,
      employmentType: dto.employmentType,
      startDate: dto.startDate,
      salary: dto.salary,
      bankAccount: dto.bankAccount,
      taxId: dto.taxId,
    };

    if (dto.workEmail !== undefined && dto.workEmail.toLowerCase() !== current.workEmail.toLowerCase()) {
      await this.assertEmailFree(user, dto.workEmail);
    }
    patch.workEmail = dto.workEmail;

    if (dto.departmentId !== undefined && dto.departmentId !== current.departmentId) {
      const dept = await this.requireDepartment(user, dto.departmentId);
      patch.departmentId = dept.id;
      changes.push({ field: 'department', previousValue: current.departmentName, newValue: dept.name });
    }

    if (dto.managerId !== undefined && (dto.managerId || null) !== current.managerId) {
      if (dto.managerId === id) throw new BadRequestException('An employee cannot manage themselves');
      const manager = dto.managerId ? await this.requireManager(user, dto.managerId) : null;
      patch.managerId = manager?.id ?? null;
      changes.push({ field: 'manager', previousValue: current.managerName, newValue: manager?.fullName ?? null });
    }

    const defined = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    try {
      const updated = await this.repo.update(user.tenantId, id, defined, changes, user.sub);
      return toView(updated, user.roles);
    } catch (err) {
      if (err instanceof DuplicateEmailError) await this.assertEmailFree(user, dto.workEmail ?? '');
      throw err;
    }
  }

  private async mustFind(user: AuthUser, id: string): Promise<EmployeeRecord> {
    const record = await this.repo.findById(user.tenantId, id);
    if (!record) throw new NotFoundException();
    return record;
  }

  /** HR and payroll read any record; an employee reads only their own. */
  private assertCanView(user: AuthUser, record: EmployeeRecord): void {
    const privileged = user.roles.includes('hr_admin') || user.roles.includes('payroll_admin');
    if (!privileged && record.oktaUserId !== user.sub) throw new ForbiddenException();
  }

  private async requireDepartment(user: AuthUser, departmentId: string | undefined): Promise<Department> {
    const dept = departmentId ? await this.repo.findDepartment(user.tenantId, departmentId) : null;
    if (!dept) throw new BadRequestException('Choose a department');
    return dept;
  }

  private async requireManager(user: AuthUser, managerId: string): Promise<EmployeeRecord> {
    const manager = await this.repo.findById(user.tenantId, managerId);
    if (!manager) throw new BadRequestException('Unknown manager');
    return manager;
  }

  private async assertEmailFree(user: AuthUser, email: string): Promise<void> {
    const existing = await this.repo.findByEmail(user.tenantId, email);
    if (existing) {
      throw new ConflictException({
        code: 'duplicate_employee',
        message: 'An employee with this email already has a record',
        existingId: existing.id,
        existingEmployeeNumber: existing.employeeNumber,
        existingName: existing.fullName,
      });
    }
  }
}
