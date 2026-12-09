import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { api, type Department, type EmployeeSummary } from '../api/client'
import { useSession } from '../auth/session'
import { Icon, initials, StatusBadge } from './shared'

const DEBOUNCE_MS = 300

function NewEmployeeLink() {
  return (
    <Link className="btn btn-primary" to="/employees/new">
      <Icon name="plus" />
      New employee
    </Link>
  )
}

export default function EmployeeListPage() {
  const { role } = useSession()
  const [departments, setDepartments] = useState<Department[]>([])
  const [department, setDepartment] = useState('')
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [employees, setEmployees] = useState<EmployeeSummary[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    api.listDepartments().then(setDepartments, () => setDepartments([]))
  }, [])

  useEffect(() => {
    let current = true
    setEmployees(null)
    setFailed(false)
    api.listEmployees({ department, q }).then(
      (rows) => current && setEmployees(rows),
      () => current && setFailed(true),
    )
    return () => {
      current = false
    }
  }, [department, q, attempt])

  if (role === 'employee') return <Navigate to="/me" replace />

  const isHr = role === 'hr_admin'
  const filtered = department !== '' || q !== ''
  const clearFilters = () => {
    setDepartment('')
    setSearch('')
    setQ('')
  }

  return (
    <div className="page" data-layout="table">
      <div className="crumb">Settings / Employees</div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Employees</h1>
          <p className="text-muted">Signed in as {isHr ? 'HR admin' : 'payroll admin'}</p>
        </div>
        {isHr && (
          <div className="page-actions">
            <NewEmployeeLink />
          </div>
        )}
      </div>

      <div className="page-body">
        {role === 'payroll_admin' && (
          <div className="alert alert-info" role="note">
            You are signed in as a payroll admin. Employee records are read-only for you.
          </div>
        )}

        <div className="toolbar" role="search">
          <div className="field">
            <label htmlFor="employee-search">Search employees</label>
            <input
              className="input"
              id="employee-search"
              type="search"
              placeholder="Search by name, email or job title"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="employee-department">Department</label>
            <select
              className="input"
              id="employee-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <span className="toolbar-spacer"></span>
          <span className="text-muted" role="status" aria-live="polite">
            {employees && `${employees.length} ${employees.length === 1 ? 'employee' : 'employees'}`}
          </span>
        </div>

        {failed ? (
          <div className="alert alert-danger" role="alert">
            <div>
              <strong>We couldn't load the employee list.</strong> Your records are safe. Check your connection and
              try again.
              <div>
                <button className="btn btn-secondary btn-sm" type="button" onClick={() => setAttempt((n) => n + 1)}>
                  Try again
                </button>
              </div>
            </div>
          </div>
        ) : employees === null ? (
          <div className="stack" aria-busy="true">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="skeleton skel-row"></div>
            ))}
          </div>
        ) : employees.length === 0 ? (
          <div className="empty-state">
            {filtered ? (
              <>
                <h2 className="text-xl">No employees match</h2>
                <p className="text-muted">
                  Try a different name or department, or clear the filters to see everyone.
                </p>
                <button className="btn btn-secondary" type="button" onClick={clearFilters}>
                  Clear filters
                </button>
              </>
            ) : (
              <>
                <h2 className="text-xl">No employee records yet</h2>
                <p className="text-muted">
                  Each employee has one record with their department, manager and employment details.
                  {isHr && ' Create the first one to get started.'}
                </p>
                {isHr && <NewEmployeeLink />}
              </>
            )}
          </div>
        ) : (
          <div className="table-wrap card card-flush">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Employee</th>
                  <th scope="col">Job title</th>
                  <th scope="col">Department</th>
                  <th scope="col">Manager</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((e) => (
                  <tr key={e.id} className={e.status === 'left' ? 'row-left' : ''}>
                    <td>
                      <div className="cluster">
                        <span className="avatar" aria-hidden="true">
                          {initials(e.fullName)}
                        </span>
                        <div>
                          <Link className="row-link" to={`/employees/${e.id}`}>
                            {e.fullName}
                          </Link>
                          <div className="empno">{e.employeeNumber}</div>
                        </div>
                      </div>
                    </td>
                    <td>{e.jobTitle}</td>
                    <td>{e.department.name}</td>
                    <td>{e.manager ? e.manager.name : <span className="text-faint">None</span>}</td>
                    <td>
                      <StatusBadge status={e.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
