import { useEffect, useState } from 'react'
import icons from '../../design/icons.svg'
import OrganizationDetailPanel from './OrganizationDetailPanel'
import {
  getOrganization,
  listOrganizations,
  type OrganizationDetail,
  type OrganizationSummary,
} from './organizationsApi'

type Status = 'loading' | 'ready' | 'error'

const ROW_ACTIONS = [{ id: 'view-details', label: 'View details' }]

export default function OrganizationList() {
  const [status, setStatus] = useState<Status>('loading')
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([])
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [detail, setDetail] = useState<OrganizationDetail | null>(null)
  const [detailError, setDetailError] = useState(false)

  useEffect(() => {
    listOrganizations()
      .then((rows) => {
        setOrganizations(rows)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [])

  function handleAction(actionId: string, organizationId: string) {
    setOpenMenuId(null)
    if (actionId === 'view-details') {
      setDetailError(false)
      getOrganization(organizationId).then(setDetail).catch(() => setDetailError(true))
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title">
          <h1>Organizations</h1>
        </div>
      </header>
      <div className="page-body">
        {status === 'loading' && <div className="skeleton" style={{ height: 'var(--density-row-height)' }} />}
        {status === 'error' && (
          <div className="alert alert-danger" role="alert">
            Organizations could not be loaded.
          </div>
        )}
        {detailError && (
          <div className="alert alert-danger" role="alert">
            Organization details could not be loaded.
          </div>
        )}
        {status === 'ready' && organizations.length === 0 && (
          <div className="empty-state">
            <h3>No organizations</h3>
            <p>There are no organizations you can view.</p>
          </div>
        )}
        {status === 'ready' && organizations.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {organizations.map((org) => (
                  <tr key={org.id}>
                    <td>{org.name}</td>
                    <td>
                      <div className="dropdown">
                        <button
                          type="button"
                          className="btn btn-icon"
                          aria-label={`Actions for ${org.name}`}
                          aria-haspopup="menu"
                          aria-expanded={openMenuId === org.id}
                          onClick={() => setOpenMenuId(openMenuId === org.id ? null : org.id)}
                        >
                          <svg
                            aria-hidden="true"
                            style={{ width: 'var(--icon-size-md)', height: 'var(--icon-size-md)' }}
                          >
                            <use href={`${icons}#i-sliders`} />
                          </svg>
                        </button>
                        {openMenuId === org.id && (
                          <div className="dropdown-menu" role="menu">
                            {ROW_ACTIONS.map((action) => (
                              <button
                                key={action.id}
                                type="button"
                                role="menuitem"
                                className="dropdown-item"
                                onClick={() => handleAction(action.id, org.id)}
                              >
                                {action.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {detail && <OrganizationDetailPanel organization={detail} onClose={() => setDetail(null)} />}
    </div>
  )
}
