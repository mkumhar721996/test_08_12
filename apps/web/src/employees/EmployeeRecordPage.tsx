import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { api, ApiError, type Employee, type EmployeeChange } from '../api/client'
import { useSession } from '../auth/session'
import { EMPLOYMENT_TYPE_LABELS, formatDate, initials, StatusBadge } from './shared'

type Row = [label: string, value: ReactNode] | null

function KeyValues({ rows }: { rows: Row[] }) {
  return (
    <dl className="kv">
      {rows.filter((r): r is [string, ReactNode] => r !== null).map(([label, value]) => (
        <Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card stack">
      <h2 className="text-xl">{title}</h2>
      {children}
    </section>
  )
}

const NOT_RECORDED = <span className="text-faint">Not recorded</span>

export default function EmployeeRecordPage() {
  const { id } = useParams()
  const { role } = useSession()
  const location = useLocation()
  const isOwn = id === undefined
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [history, setHistory] = useState<EmployeeChange[] | null>(null)
  const [error, setError] = useState<'not-found' | 'failed' | null>(null)
  const toast = (location.state as { toast?: string } | null)?.toast

  useEffect(() => {
    let current = true
    setEmployee(null)
    setError(null)
    const load = isOwn ? api.getMyEmployee() : api.getEmployee(id)
    load.then(
      (e) => current && setEmployee(e),
      (err) => current && setError(err instanceof ApiError && [403, 404].includes(err.status) ? 'not-found' : 'failed'),
    )
    return () => {
      current = false
    }
  }, [id, isOwn])

  const recordId = employee?.id
  useEffect(() => {
    if (role !== 'hr_admin' || !recordId) return
    let current = true
    api.getHistory(recordId).then(
      (h) => current && setHistory(h),
      () => current && setHistory([]),
    )
    return () => {
      current = false
    }
  }, [role, recordId])

  if (error === 'not-found') {
    return (
      <div className="page">
        <div className="empty-state">
          <h2 className="text-xl">We couldn't find that employee record</h2>
          <p className="text-muted">
            It may have been removed, or the link is out of date. Go back to the list to find the person.
          </p>
          <Link className="btn btn-primary" to="/employees">
            Back to employees
          </Link>
        </div>
      </div>
    )
  }
  if (error === 'failed') {
    return (
      <div className="page">
        <div className="alert alert-danger" role="alert">
          <strong>We couldn't load this record.</strong> Check your connection and try again.
        </div>
      </div>
    )
  }
  if (!employee) {
    return (
      <div className="page" aria-busy="true">
        <div className="stack">
          <div className="skeleton skel-row"></div>
          <div className="skeleton skel-block"></div>
          <div className="skeleton skel-block"></div>
        </div>
      </div>
    )
  }

  const left = employee.status === 'left'
  const hasPay = 'salary' in employee || 'bankAccount' in employee || 'taxId' in employee

  return (
    <div className="page" data-layout="split">
      <div className="crumb">
        <Link to="/employees">Employees</Link> / <span>{employee.fullName}</span>
      </div>
      <div className="stack-lg">
        <div className="page-header">
          <div className="rec-head">
            <span className="avatar" aria-hidden="true">
              {initials(employee.fullName)}
            </span>
            <div>
              <h1 className="page-title">{employee.fullName}</h1>
              <div className="cluster">
                <span className="empno">{employee.employeeNumber}</span>
                <StatusBadge status={employee.status} />
              </div>
            </div>
          </div>
          <div className="page-actions">
            {role === 'hr_admin' && !left && (
              <Link className="btn btn-primary" to={`/employees/${employee.id}/edit`}>
                Edit record
              </Link>
            )}
          </div>
        </div>

        {left ? (
          <div className="alert alert-warning" role="note">
            <div>
              <strong>Left{employee.endDate && ` on ${formatDate(employee.endDate)}`}.</strong> This record is closed
              and can't be edited. It stays here for reference.
            </div>
          </div>
        ) : role === 'payroll_admin' ? (
          <div className="alert alert-info" role="note">
            Read-only view for payroll admins.
          </div>
        ) : isOwn ? (
          <div className="alert alert-info" role="note">
            This is your own record. Ask HR if something needs correcting.
          </div>
        ) : null}

        <div className="grid grid-2">
          <div className="stack-lg">
            <Card title="Employment details">
              <KeyValues
                rows={[
                  ['Job title', employee.jobTitle],
                  ['Employment type', EMPLOYMENT_TYPE_LABELS[employee.employmentType]],
                  ['Start date', formatDate(employee.startDate)],
                  left && employee.endDate ? ['End date', formatDate(employee.endDate)] : null,
                  employee.workEmail ? ['Work email', employee.workEmail] : null,
                ]}
              />
            </Card>
            <Card title="Department and manager">
              <KeyValues
                rows={[
                  ['Department', employee.department.name],
                  employee.manager ? ['Manager', employee.manager.name] : null,
                ]}
              />
            </Card>
          </div>
          <div className="stack-lg">
            {hasPay && (
              <Card title="Pay and tax">
                <p className="text-muted">Only HR and payroll admins can see these details.</p>
                <KeyValues
                  rows={[
                    ['Salary', employee.salary != null ? `${employee.salary.toLocaleString('en-GB')} a year` : NOT_RECORDED],
                    ['Bank account', employee.bankAccount ?? NOT_RECORDED],
                    ['Tax ID', employee.taxId ?? NOT_RECORDED],
                  ]}
                />
              </Card>
            )}
          </div>
        </div>

        {role === 'hr_admin' && (
          <Card title="Change history">
            <p className="text-muted">Previous departments and managers, newest first.</p>
            {history === null ? (
              <div className="skeleton skel-row"></div>
            ) : history.length === 0 ? (
              <p className="text-muted">No department or manager changes yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Changed</th>
                      <th scope="col">Field</th>
                      <th scope="col">Previous value</th>
                      <th scope="col">New value</th>
                      <th scope="col">Changed by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((c, i) => (
                      <tr key={i}>
                        <td>{formatDate(c.changedAt.slice(0, 10))}</td>
                        <td>{c.field === 'department' ? 'Department' : 'Manager'}</td>
                        <td>{c.previousValue ?? 'None'}</td>
                        <td>{c.newValue ?? 'None'}</td>
                        <td>{c.changedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
