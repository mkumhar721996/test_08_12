import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { navigate } from '../navigate'
import {
  PRIORITIES,
  SEVERITIES,
  createDefect,
  listComponents,
  type Defect,
  type DefectComponent,
  type Priority,
  type Severity,
} from './api'
import { Icon } from './Icon'
import { REQUIRED_FIELDS, validateDefectForm, type RequiredField } from './validateDefectForm'
import './defects.css'

interface FormValues {
  title: string
  description: string
  componentId: string
  severity: string
  priority: string
}

const EMPTY: FormValues = { title: '', description: '', componentId: '', severity: '', priority: '' }

type Errors = Partial<Record<RequiredField, string>>

function groupByProject(components: DefectComponent[]): [string, DefectComponent[]][] {
  const groups = new Map<string, DefectComponent[]>()
  for (const c of components) groups.set(c.project, [...(groups.get(c.project) ?? []), c])
  return [...groups]
}

export default function DefectForm({ onCreated }: { onCreated: (defect: Defect) => void }) {
  const [values, setValues] = useState<FormValues>(EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const [components, setComponents] = useState<DefectComponent[]>([])
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [focusSummary, setFocusSummary] = useState(0)
  const summaryRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    listComponents().then((list) => {
      if (active) setComponents(list)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (focusSummary > 0) summaryRef.current?.focus()
  }, [focusSummary])

  const missing = REQUIRED_FIELDS.filter((f) => errors[f.id])

  function change(field: keyof FormValues) {
    return (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = e.target.value
      setValues((v) => ({ ...v, [field]: value }))
      if (field in errors && value.trim() !== '') {
        setErrors((prev) => {
          const next = { ...prev }
          delete next[field as RequiredField]
          return next
        })
      }
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaveFailed(false)
    const found = validateDefectForm(values)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      setFocusSummary((n) => n + 1)
      return
    }
    setSaving(true)
    const result = await createDefect({
      title: values.title.trim(),
      description: values.description.trim(),
      componentId: values.componentId,
      severity: (values.severity || null) as Severity | null,
      priority: (values.priority || null) as Priority | null,
    })
    setSaving(false)
    if (result.ok) {
      onCreated(result.defect)
      return
    }
    if (result.kind === 'validation') {
      setErrors(result.errors as Errors)
      setFocusSummary((n) => n + 1)
      return
    }
    setSaveFailed(true)
  }

  function describedBy(field: RequiredField, hint?: string) {
    return [hint, errors[field] ? `${field}-err` : null].filter(Boolean).join(' ') || undefined
  }

  return (
    <main className="page">
      <div className="page-header">
        <div className="page-title">
          <nav aria-label="Breadcrumb">
            <ol className="breadcrumb">
              <li>Boards</li>
              <li aria-current="page">Report a defect</li>
            </ol>
          </nav>
          <h1>Report a defect</h1>
          <p className="text-muted">
            Describe what went wrong so someone else can reproduce it. Fields marked required must be filled in.
          </p>
        </div>
      </div>

      <div className="page-body">
        <form className="form-page stack-lg stack" noValidate aria-label="New defect" onSubmit={submit}>
          {saveFailed && (
            <div className="alert alert-danger" role="alert">
              <Icon name="flag" />
              <div>
                <strong>The defect was not saved</strong>
                <p>
                  We could not reach the server, so nothing was created. What you typed is still in the form. Try
                  again in a moment.
                </p>
              </div>
            </div>
          )}

          {missing.length > 0 && (
            <div className="alert alert-danger" role="alert" tabIndex={-1} ref={summaryRef}>
              <Icon name="flag" />
              <div>
                <strong>
                  The defect was not created. {missing.length} required {missing.length === 1 ? 'field is' : 'fields are'}{' '}
                  empty:
                </strong>
                <ul className="summary-list">
                  {missing.map((f) => (
                    <li key={f.id}>
                      <a
                        href={`#${f.id}`}
                        onClick={(e) => {
                          e.preventDefault()
                          document.getElementById(f.id)?.focus()
                        }}
                      >
                        {f.label} is empty
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="form-section">
            <div className="field">
              <label htmlFor="title">
                Title <span className="req-mark">(required)</span>
              </label>
              <input
                className={`input${errors.title ? ' is-invalid' : ''}`}
                id="title"
                name="title"
                maxLength={120}
                autoComplete="off"
                placeholder="e.g. Payslip PDF shows last month's tax total"
                value={values.title}
                onChange={change('title')}
                aria-invalid={errors.title ? true : undefined}
                aria-describedby={describedBy('title', 'title-hint')}
              />
              <div className="field-hint" id="title-hint">
                One line that names the problem.
              </div>
              {errors.title && (
                <div className="field-error" id="title-err">
                  {errors.title}
                </div>
              )}
            </div>

            <div className="field">
              <label htmlFor="description">
                Description <span className="req-mark">(required)</span>
              </label>
              <textarea
                className={`textarea${errors.description ? ' is-invalid' : ''}`}
                id="description"
                name="description"
                rows={6}
                value={values.description}
                onChange={change('description')}
                aria-invalid={errors.description ? true : undefined}
                aria-describedby={describedBy('description', 'description-hint')}
              />
              <div className="field-hint" id="description-hint">
                Steps to reproduce, what you expected and what happened instead.
              </div>
              {errors.description && (
                <div className="field-error" id="description-err">
                  {errors.description}
                </div>
              )}
            </div>

            <div className="field">
              <label htmlFor="componentId">
                Project / component <span className="req-mark">(required)</span>
              </label>
              <select
                className={`select${errors.componentId ? ' is-invalid' : ''}`}
                id="componentId"
                name="componentId"
                value={values.componentId}
                onChange={change('componentId')}
                aria-invalid={errors.componentId ? true : undefined}
                aria-describedby={describedBy('componentId')}
              >
                <option value="">Choose a project and component</option>
                {groupByProject(components).map(([project, items]) => (
                  <optgroup key={project} label={project}>
                    {items.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {errors.componentId && (
                <div className="field-error" id="componentId-err">
                  {errors.componentId}
                </div>
              )}
            </div>
          </div>

          <div className="form-section">
            <div className="grid-2 grid">
              <div className="field">
                <label htmlFor="severity">Severity</label>
                <select
                  className="select"
                  id="severity"
                  name="severity"
                  value={values.severity}
                  onChange={change('severity')}
                  aria-describedby="severity-hint"
                >
                  <option value="">Not set</option>
                  {SEVERITIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <div className="field-hint" id="severity-hint">
                  Your suggestion for how badly it hurts. Triage may change it.
                </div>
              </div>
              <div className="field">
                <label htmlFor="priority">Priority</label>
                <select
                  className="select"
                  id="priority"
                  name="priority"
                  value={values.priority}
                  onChange={change('priority')}
                  aria-describedby="priority-hint"
                >
                  <option value="">Not set</option>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <div className="field-hint" id="priority-hint">
                  Usually set during triage. Leave it if you are unsure.
                </div>
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating defect…' : 'Create defect'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/')}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}
