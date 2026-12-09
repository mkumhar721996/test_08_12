import { Role } from '../auth/auth.types';
import { EmployeeRecord, EmployeeStatus, EmploymentType } from './employees.repository';

export interface EmployeeSummaryView {
  id: string;
  employeeNumber: string;
  fullName: string;
  jobTitle: string;
  status: EmployeeStatus;
  department: { id: string; name: string };
  manager: { id: string; name: string } | null;
}

export interface EmployeeView extends EmployeeSummaryView {
  employmentType: EmploymentType;
  startDate: string;
  endDate: string | null;
  workEmail?: string;
  salary?: number | null;
  bankAccount?: string | null;
  taxId?: string | null;
}

export function toSummaryView(r: EmployeeRecord): EmployeeSummaryView {
  return {
    id: r.id,
    employeeNumber: r.employeeNumber,
    fullName: r.fullName,
    jobTitle: r.jobTitle,
    status: r.status,
    department: { id: r.departmentId, name: r.departmentName },
    manager: r.managerId ? { id: r.managerId, name: r.managerName ?? '' } : null,
  };
}

/**
 * Shapes a record for the caller. Pay fields and work email exist only on the
 * HR and payroll views; an employee's view omits them entirely (not null).
 */
export function toView(r: EmployeeRecord, roles: Role[]): EmployeeView {
  const view: EmployeeView = {
    ...toSummaryView(r),
    employmentType: r.employmentType,
    startDate: r.startDate,
    endDate: r.endDate,
  };
  if (roles.includes('hr_admin') || roles.includes('payroll_admin')) {
    view.workEmail = r.workEmail;
    view.salary = r.salary;
    view.bankAccount = r.bankAccount;
    view.taxId = r.taxId;
  }
  return view;
}
