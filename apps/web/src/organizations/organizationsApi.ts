export interface FundraisingConsultant {
  fullName: string
  email: string | null
  phone: string | null
}

export interface OrganizationSummary {
  id: string
  name: string
}

/** `fundraisingConsultant` is null when unassigned and absent when the API withholds it. */
export interface OrganizationDetail extends OrganizationSummary {
  fundraisingConsultant?: FundraisingConsultant | null
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`)
  }
  return (await response.json()) as T
}

export function listOrganizations(): Promise<OrganizationSummary[]> {
  return getJson('/organizations')
}

export function getOrganization(id: string): Promise<OrganizationDetail> {
  return getJson(`/organizations/${encodeURIComponent(id)}`)
}
