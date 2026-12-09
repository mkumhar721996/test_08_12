import { useCallback, useEffect, useState } from 'react'
import './departments.css'
import { DeleteDepartmentDialog } from './DeleteDepartmentDialog'
import { DepartmentForm, type FormError } from './DepartmentForm'
import { DepartmentsTable } from './DepartmentsTable'
import { Icon } from './Icon'
import {
  ApiError,
  createDepartment,
  deleteDepartment,
  listDepartments,
  renameDepartment,
  type Department,
  type DepartmentList,
} from './api'

type Load = { state: 'loading' } | { state: 'error' } | ({ state: 'ready' } & DepartmentList)
type FormMode = { mode: 'add' } | { mode: 'rename'; department: Department }

const TOAST_MS = 5000

export function DepartmentsPage() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [form, setForm] = useState<FormMode | null>(null)
  const [formError, setFormError] = useState<FormError | null>(null)
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Department | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoad({ state: 'loading' })
    try {
      setLoad({ state: 'ready', ...(await listDepartments()) })
    } catch {
      setLoad({ state: 'error' })
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  const openForm = (next: FormMode) => {
    setFormError(null)
    setForm(next)
  }

  const submit = async (rawName: string) => {
    if (!form) return
    const name = rawName.trim()
    if (!name) {
      setFormError({ kind: 'blank' })
      return
    }
    setSaving(true)
    try {
      if (form.mode === 'add') {
        await createDepartment(name)
        setToast(`Department “${name}” added`)
      } else {
        await renameDepartment(form.department.id, name)
        setToast(`Department renamed to “${name}”`)
      }
      setForm(null)
      await refresh()
    } catch (e) {
      if (e instanceof ApiError && e.field === 'name' && e.code === 'duplicate') {
        setFormError({ kind: 'duplicate', name })
      } else if (e instanceof ApiError && e.field === 'name' && e.code === 'blank') {
        setFormError({ kind: 'blank' })
      } else {
        setToast('We couldn’t save that. Nothing has been changed. Try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await deleteDepartment(pendingDelete.id)
      setToast(`Department “${pendingDelete.name}” deleted`)
      setPendingDelete(null)
      await refresh()
    } catch {
      setPendingDelete(null)
      setToast('We couldn’t delete that department. Nothing has been changed.')
      await refresh()
    } finally {
      setDeleting(false)
    }
  }

  const canManage = load.state === 'ready' && load.canManage
  const departments = load.state === 'ready' ? load.departments : []
  const addButton = (
    <button className="btn btn-primary" type="button" onClick={() => openForm({ mode: 'add' })}>
      <Icon name="plus" />
      Add department
    </button>
  )

  return (
    <main className="page" data-layout="table">
      <div className="crumb">Settings / Departments</div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Departments</h1>
          <p className="text-muted">The flat list of departments employees are assigned to.</p>
        </div>
      </div>

      <div className="page-body">
        {load.state === 'loading' && (
          <div className="stack" aria-busy="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton skel-row" />
            ))}
          </div>
        )}

        {load.state === 'error' && (
          <div className="alert alert-danger" role="alert">
            <strong>We couldn't load the departments.</strong> Nothing has been changed. Check your connection and try again.
            <div>
              <button className="btn btn-secondary btn-sm" type="button" onClick={() => void refresh()}>
                Try again
              </button>
            </div>
          </div>
        )}

        {load.state === 'ready' && (
          <>
            {!load.canManage && (
              <div className="alert alert-info" role="note">
                You are signed in as a payroll admin. The department list is read-only for you.
              </div>
            )}
            <div className="toolbar">
              <span className="text-muted" role="status" aria-live="polite">
                {departments.length} {departments.length === 1 ? 'department' : 'departments'}
              </span>
              <span className="toolbar-spacer" />
              {canManage && departments.length > 0 && addButton}
            </div>
            {canManage && form && (
              <DepartmentForm
                key={form.mode === 'rename' ? form.department.id : 'add'}
                target={form.mode === 'rename' ? form.department.name : undefined}
                initialValue={form.mode === 'rename' ? form.department.name : ''}
                error={formError}
                pending={saving}
                onSubmit={(name) => void submit(name)}
                onCancel={() => setForm(null)}
              />
            )}
            {departments.length === 0 ? (
              <div className="empty-state">
                <h2 className="text-xl">No departments yet</h2>
                <p className="text-muted">
                  Departments group your employees. Add the first one, then assign people to it from their employee record.
                </p>
                {canManage && addButton}
              </div>
            ) : (
              <DepartmentsTable
                departments={departments}
                canManage={canManage}
                onRename={(department) => openForm({ mode: 'rename', department })}
                onDelete={setPendingDelete}
              />
            )}
          </>
        )}
      </div>

      {pendingDelete && (
        <DeleteDepartmentDialog
          name={pendingDelete.name}
          pending={deleting}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setPendingDelete(null)}
        />
      )}
      {toast && (
        <div className="toast-status" role="status">
          {toast}
        </div>
      )}
    </main>
  )
}
