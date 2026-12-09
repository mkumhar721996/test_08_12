import type { EmployeeStatus, EmploymentType } from '../api/client'
import sprite from '../../design/icons.svg'

/** A glyph from the design system's icon sprite; decorative, so always paired with text. */
export function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`${sprite}#i-${name}`} />
    </svg>
  )
}

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contract: 'Contract',
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
}

/** '2021-06-01' becomes '1 Jun 2021'. */
export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function StatusBadge({ status }: { status: EmployeeStatus }) {
  return status === 'left' ? (
    <span className="badge">Left</span>
  ) : (
    <span className="badge badge-success">Active</span>
  )
}
