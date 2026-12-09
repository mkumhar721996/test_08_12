import FundraisingConsultantSection from './FundraisingConsultantSection'
import type { OrganizationDetail } from './organizationsApi'

interface Props {
  organization: OrganizationDetail
  onClose?: () => void
}

export default function OrganizationDetailPanel({ organization, onClose }: Props) {
  return (
    <aside
      className="drawer is-open"
      aria-label="Organization details"
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--density-gap)' }}
    >
      <dl style={{ margin: 0 }}>
        <dt className="field-label">Name</dt>
        <dd style={{ margin: 0 }}>{organization.name}</dd>
      </dl>
      <FundraisingConsultantSection consultant={organization.fundraisingConsultant} />
      <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
        <button type="button" className="btn btn-secondary">
          Edit
        </button>
        <button type="button" className="btn btn-danger">
          Delete
        </button>
        {onClose && (
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        )}
      </div>
    </aside>
  )
}
