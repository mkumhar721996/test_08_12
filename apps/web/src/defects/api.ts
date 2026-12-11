export type Severity = 'Critical' | 'Major' | 'Minor' | 'Trivial'
export type Priority = 'High' | 'Medium' | 'Low'

export const SEVERITIES: readonly Severity[] = ['Critical', 'Major', 'Minor', 'Trivial']
export const PRIORITIES: readonly Priority[] = ['High', 'Medium', 'Low']

export interface CreateDefectInput {
  title: string
  description: string
  componentId: string
  severity: Severity | null
  priority: Priority | null
}

export interface Defect extends CreateDefectInput {
  id: string
  number: number
  component: string
  createdAt: string
}

export interface DefectComponent {
  id: string
  project: string
  name: string
}

export type CreateDefectResult =
  | { ok: true; defect: Defect }
  | { ok: false; kind: 'validation'; errors: Record<string, string> }
  | { ok: false; kind: 'network' }

export type GetDefectResult = { ok: true; defect: Defect } | { ok: false; kind: 'not-found' | 'network' }

export async function createDefect(input: CreateDefectInput): Promise<CreateDefectResult> {
  try {
    const res = await fetch('/api/defects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (res.status === 201) return { ok: true, defect: (await res.json()) as Defect }
    if (res.status === 400) {
      const body = (await res.json()) as { errors?: Record<string, string> }
      return { ok: false, kind: 'validation', errors: body.errors ?? {} }
    }
    return { ok: false, kind: 'network' }
  } catch {
    return { ok: false, kind: 'network' }
  }
}

export async function getDefect(id: string): Promise<GetDefectResult> {
  try {
    const res = await fetch(`/api/defects/${encodeURIComponent(id)}`)
    if (res.status === 404) return { ok: false, kind: 'not-found' }
    if (!res.ok) return { ok: false, kind: 'network' }
    return { ok: true, defect: (await res.json()) as Defect }
  } catch {
    return { ok: false, kind: 'network' }
  }
}

export async function listComponents(): Promise<DefectComponent[]> {
  try {
    const res = await fetch('/api/defect-components')
    return res.ok ? ((await res.json()) as DefectComponent[]) : []
  } catch {
    return []
  }
}
