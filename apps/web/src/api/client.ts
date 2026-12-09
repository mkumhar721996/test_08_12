import { getAccessToken } from '../auth/session'

export type EmploymentType = 'full_time' | 'part_time' | 'contract'
export type EmployeeStatus = 'active' | 'left'

export interface PersonRef {
  id: string
  name: string
}

export interface EmployeeSummary {
  id: string
  employeeNumber: string
  fullName: string
  jobTitle: string
  status: EmployeeStatus
  department: PersonRef
  manager: PersonRef | null
}

/** Pay fields and workEmail are absent (not null) in an employee's own view. */
export interface Employee extends EmployeeSummary {
  employmentType: EmploymentType
  startDate: string
  endDate: string | null
  workEmail?: string
  salary?: number | null
  bankAccount?: string | null
  taxId?: string | null
}

export interface Department {
  id: string
  name: string
}

export interface EmployeeChange {
  field: 'department' | 'manager'
  previousValue: string | null
  newValue: string | null
  changedBy: string
  changedAt: string
}

export interface EmployeeInput {
  fullName: string
  workEmail: string
  jobTitle: string
  employmentType: EmploymentType
  startDate: string
  departmentId: string
  managerId: string | null
}

export interface ListParams {
  department?: string
  q?: string
}

export interface ApiErrorBody {
  code?: string
  message?: string
  existingId?: string
  existingEmployeeNumber?: string
  existingName?: string
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiErrorBody,
  ) {
    super(body.message ?? `Request failed with ${status}`)
  }
}

const base = () => import.meta.env.VITE_API_BASE_URL ?? ''

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken()
  const res = await fetch(`${base()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => ({})))
  return res.json() as Promise<T>
}

export const api = {
  listEmployees({ department, q }: ListParams = {}) {
    const params = new URLSearchParams()
    if (department) params.set('department', department)
    if (q) params.set('q', q)
    const qs = params.toString()
    return request<EmployeeSummary[]>(`/employees${qs ? `?${qs}` : ''}`)
  },
  getEmployee: (id: string) => request<Employee>(`/employees/${encodeURIComponent(id)}`),
  getMyEmployee: () => request<Employee>('/employees/me'),
  getHistory: (id: string) => request<EmployeeChange[]>(`/employees/${encodeURIComponent(id)}/history`),
  listDepartments: () => request<Department[]>('/departments'),
  createEmployee: (input: EmployeeInput) =>
    request<Employee>('/employees', { method: 'POST', body: JSON.stringify(input) }),
  updateEmployee: (id: string, input: Partial<EmployeeInput>) =>
    request<Employee>(`/employees/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),
}
