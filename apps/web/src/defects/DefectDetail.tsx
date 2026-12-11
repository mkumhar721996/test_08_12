import { useCallback, useEffect, useState } from 'react'
import { navigate } from '../navigate'
import { getDefect, type Defect } from './api'
import { defectKey } from './format'
import { Icon } from './Icon'
import './defects.css'

type State = { status: 'loading' } | { status: 'loaded'; defect: Defect } | { status: 'error'; notFound: boolean }

const SEVERITY_BADGE: Record<string, string> = {
  Critical: 'badge-danger',
  Major: 'badge-warning',
  Minor: 'badge-info',
  Trivial: '',
}
const PRIORITY_BADGE: Record<string, string> = { High: 'badge-danger', Medium: 'badge-warning', Low: '' }

function Level({ value, badges }: { value: string | null; badges: Record<string, string> }) {
  if (!value) return <span className="not-set">Not set</span>
  return <span className={`badge ${badges[value] ?? ''}`.trim()}>{value}</span>
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function DefectDetail({ id }: { id: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  const load = useCallback(() => {
    let active = true
    setState({ status: 'loading' })
    getDefect(id).then((result) => {
      if (!active) return
      setState(result.ok ? { status: 'loaded', defect: result.defect } : { status: 'error', notFound: result.kind === 'not-found' })
    })
    return () => {
      active = false
    }
  }, [id])

  useEffect(() => load(), [load])

  const defect = state.status === 'loaded' ? state.defect : null

  return (
    <main className="page">
      <div className="page-header">
        <div className="page-title">
          <nav aria-label="Breadcrumb">
            <ol className="breadcrumb">
              <li>Boards</li>
              <li>Defects</li>
              <li aria-current="page">{defect ? defectKey(defect.number) : 'Defect'}</li>
            </ol>
          </nav>
          {defect ? (
            <>
              <h1 className="title-wrap">{defect.title}</h1>
              <p className="text-muted">
                <span className="id-mono">{defectKey(defect.number)}</span> reported on {formatDate(defect.createdAt)}
              </p>
            </>
          ) : (
            <h1>Defect</h1>
          )}
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/defects/new')}>
            Report another defect
          </button>
        </div>
      </div>

      <div className="page-body">
        {state.status === 'loading' && (
          <div className="card stack" aria-busy="true">
            <div className="defect-facts">
              <span className="skeleton" />
              <span className="skeleton" />
              <span className="skeleton" />
            </div>
            <hr className="divider" />
            <span className="skeleton" />
            <span className="skeleton" />
            <span className="skeleton" />
          </div>
        )}

        {state.status === 'error' && (
          <div className="alert alert-danger" role="alert">
            <Icon name="flag" />
            <div>
              <strong>We could not open this defect</strong>
              <p>
                {state.notFound
                  ? 'This defect was not found. Check the link, or report a new defect.'
                  : 'The details did not load. Your defect is stored; try opening it again.'}
              </p>
            </div>
            {!state.notFound && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
                Try again
              </button>
            )}
          </div>
        )}

        {defect && (
          <div className="card stack">
            <dl className="defect-facts">
              <div>
                <dt>Project / component</dt>
                <dd>{defect.component}</dd>
              </div>
              <div>
                <dt>Severity</dt>
                <dd>
                  <Level value={defect.severity} badges={SEVERITY_BADGE} />
                </dd>
              </div>
              <div>
                <dt>Priority</dt>
                <dd>
                  <Level value={defect.priority} badges={PRIORITY_BADGE} />
                </dd>
              </div>
            </dl>
            <hr className="divider" />
            <div className="stack-sm stack">
              <h2 className="text-xl">Description</h2>
              <p className="defect-body">{defect.description}</p>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
