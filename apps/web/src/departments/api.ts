export interface Department {
  id: string
  name: string
  employeeCount: number
}

export interface DepartmentList {
  departments: Department[]
  canManage: boolean
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
    readonly field?: string,
  ) {
    super(`Request failed with status ${status}`)
  }
}

type TokenProvider = () => Promise<string>

let getAccessToken: TokenProvider = async () => ''

/** Sign-in (Okta) is outside this story: the host app injects how to get the bearer token. */
export function setAccessTokenProvider(provider: TokenProvider) {
  getAccessToken = provider
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await getAccessToken()
  const response = await fetch(`/api/departments${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}))
    throw new ApiError(response.status, detail.code, detail.field)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const listDepartments = () => request<DepartmentList>('GET', '')
export const createDepartment = (name: string) => request<Department>('POST', '', { name })
export const renameDepartment = (id: string, name: string) =>
  request<Department>('PATCH', `/${id}`, { name })
export const deleteDepartment = (id: string) => request<void>('DELETE', `/${id}`)
