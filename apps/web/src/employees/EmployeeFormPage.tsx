import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import {
  api,
  ApiError,
  type ApiErrorBody,
  type Department,
  type Employee,
  type EmployeeSummary,
  type EmploymentType,
} from '../api/client'
import { useSession } from '../auth/session'
import { EMPLOYMENT_TYPE_LABELS } from './shared'

interface FormValues {
  fullName: string
  workEmail: string
  jobTitle: string
  employmentType: EmploymentType
  startDate: string
  departmentId: string
  managerId: string
}

const EMPTY: FormValues = {
  fullName: '',
  workEmail: '',
  jobTitle: '',
  employmentType: 'full_time',
  startDate: '',
  departmentId: '',
  managerId: '',
}

type SaveError = { kind: 'no-department' } | { kind: 'duplicate'; body: ApiErrorBody } | { kind: 'failed' }

export default function EmployeeFormPage() {
  const { id } = useParams()
  const { role } = useSession()
  const navigate = useNavigate()
  const editing = id !== undefined
  const [values, setValues] = useState<FormValues>(EMPTY)
  const [departments, setDepartments] = useState<Department[]>([])
  const [people, setPeople] = useState<EmployeeSummary[]>([])
  const [current, setCurrent] = useState<Employee | null>(null)
  const [ready, setReady] = useState(!editing)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<SaveError | null>(null)

  useEffect(() => {
    if (role !== 'hr_admin') return
    let live = true
    Promise.all([api.listDepartments(), api.listEmployees({}), editing ? api.getEmployee(id) : null]).then(
      ([depts, list, employee]) => {
        if (!live) return
        setDepartments(depts)
        setPeople(list)
        if (employee) {
          setCurrent(employee)
          setValues({
            fullName: employee.fullName,
            workEmail: employee.workEmail ?? '',
            jobTitle: employee.jobTitle,
            employmentType: employee.employmentType,
            startDate: employee.startDate,
            departmentId: employee.department.id,
            managerId: employee.manager?.id ?? '',
          })
        }
        setReady(true)
      },
      () => live && setLoadFailed(true),
    )
    return () => {
      live = false
    }
  }, [role, editing, id])

  if (role !== 'hr_admin') return <Navigate to="/employees" replace />

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!values.departmentId) {
      setError({ kind: 'no-department' })
      return
    }
    setSaving(true)
    setError(null)
    const input = { ...values, managerId: values.managerId || null }
    try {
      const saved = editing ? await api.updateEmployee(id, input) : await api.createEmployee(input)
      navigate(`/employees/${saved.id}`, { state: { toast: editing ? 'Changes saved' : 'Employee record created' } })
    } catch (err) {
      if (err instanceof ApiError && err.body.code === 'duplicate_employee') setError({ kind: 'duplicate', body: err.body })
      else if (err instanceof ApiError && err.body.code === 'record_left' && current) setCurrent({ ...current, status: 'left' })
      else setError({ kind: 'failed' })
      setSaving(false)
    }
  }

  const crumb = (
    <div className="crumb">
      <Link to="/employees">Employees</Link> / <span>{editing ? (current?.fullName ?? 'Edit') : 'New employee'}</span>
    </div>
  )

  if (loadFailed) {
    return (
      <div className="page form-page">
        {crumb}
        <div className="alert alert-danger" role="alert">
          <strong>We couldn't load this form.</strong> Check your connection and try again.
        </div>
      </div>
    )
  }
  if (!ready) {
    return (
      <div className="page form-page" aria-busy="true">
        <div className="stack">
          <div className="skeleton skel-row"></div>
          <div className="skeleton skel-block"></div>
        </div>
      </div>
    )
  }

  if (current?.status === 'left') {
    return (
      <div className="page form-page" data-layout="form">
        {crumb}
        <div className="page-header">
          <h1 className="page-title">Edit {current.fullName}</h1>
        </div>
        <div className="alert alert-warning" role="alert">
          <div>
            <strong>This record can't be edited</strong>
            <p>{current.fullName} has left, and records for people who have left are closed. You can still view it.</p>
          </div>
        </div>
        <div className="form-actions">
          <Link className="btn btn-secondary" to={`/employees/${current.id}`}>
            View record
          </Link>
        </div>
      </div>
    )
  }

  const noDepartment = error?.kind === 'no-department'
  const duplicate = error?.kind === 'duplicate' ? error.body : null
  const managers = people.filter((p) => p.status === 'active' && p.id !== id)

  return (
    <div className="page form-page" data-layout="form">
      {crumb}
      <div className="page-header">
        <div>
          <h1 className="page-title">{editing ? `Edit ${current?.fullName ?? ''}` : 'New employee'}</h1>
          {editing && (
            <p className="text-muted">
              Changing the department or manager keeps the previous one in the change history.
            </p>
          )}
        </div>
      </div>

      {noDepartment && (
        <div className="alert alert-danger" role="alert">
          <div>
            <strong>The record wasn't saved.</strong> Choose a department for this employee, then save again.
          </div>
        </div>
      )}
      {duplicate && (
        <div className="alert alert-danger" role="alert">
          <div>
            <strong>The record wasn't saved.</strong> {duplicate.existingName ?? 'This person'} already has a record (
            <span className="empno">{duplicate.existingEmployeeNumber}</span>). It hasn't been changed.{' '}
            <Link to={`/employees/${duplicate.existingId}`}>Open existing record</Link>
          </div>
        </div>
      )}
      {error?.kind === 'failed' && (
        <div className="alert alert-danger" role="alert">
          <div>
            <strong>The record wasn't saved.</strong> Something went wrong on our side. Try again in a moment.
          </div>
        </div>
      )}

      <form className="stack-lg" onSubmit={submit} noValidate>
        <section className="card stack">
          <h2 className="text-xl">Personal and contact</h2>
          <div className="grid-form">
            <div className="field">
              <label htmlFor="full-name">Full name</label>
              <input
                className="input"
                id="full-name"
                value={values.fullName}
                onChange={(e) => set('fullName', e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="work-email">Work email</label>
              <input
                className="input"
                id="work-email"
                type="email"
                value={values.workEmail}
                aria-describedby={duplicate ? 'email-error' : undefined}
                onChange={(e) => set('workEmail', e.target.value)}
              />
              {duplicate && (
                <div id="email-error" className="field-error" role="alert">
                  An employee with this email already has a record.
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="card stack">
          <h2 className="text-xl">Employment</h2>
          <div className="grid-form">
            <div className="field">
              <label htmlFor="job-title">Job title</label>
              <input
                className="input"
                id="job-title"
                value={values.jobTitle}
                onChange={(e) => set('jobTitle', e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="employment-type">Employment type</label>
              <select
                className="input"
                id="employment-type"
                value={values.employmentType}
                onChange={(e) => set('employmentType', e.target.value as EmploymentType)}
              >
                {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="start-date">Start date</label>
              <input
                className="input"
                id="start-date"
                type="date"
                value={values.startDate}
                onChange={(e) => set('startDate', e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="card stack">
          <h2 className="text-xl">Department and manager</h2>
          <div className="grid-form">
            <div className="field">
              <label htmlFor="department">Department (required)</label>
              <select
                className="input"
                id="department"
                required
                aria-describedby={noDepartment ? 'department-hint department-error' : 'department-hint'}
                value={values.departmentId}
                onChange={(e) => set('departmentId', e.target.value)}
              >
                <option value="">Choose a department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <div id="department-hint" className="field-hint">
                Each employee belongs to one department.
              </div>
              {noDepartment && (
                <div id="department-error" className="field-error" role="alert">
                  Choose a department. A record can't be saved without one.
                </div>
              )}
            </div>
            <div className="field">
              <label htmlFor="manager">Manager (optional)</label>
              <select
                className="input"
                id="manager"
                value={values.managerId}
                onChange={(e) => set('managerId', e.target.value)}
              >
                <option value="">No manager</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
              <div className="field-hint">Leave empty if this person has no manager.</div>
            </div>
          </div>
        </section>

        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create record'}
          </button>
          <Link className="btn btn-secondary" to={editing ? `/employees/${id}` : '/employees'}>
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
