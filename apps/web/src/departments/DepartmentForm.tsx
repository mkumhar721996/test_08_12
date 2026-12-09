import { useId, useState, type FormEvent } from 'react'

export type FormError = { kind: 'blank' } | { kind: 'duplicate'; name: string }

interface Props {
  /** The department being renamed; undefined when adding. */
  target?: string
  initialValue: string
  error: FormError | null
  pending: boolean
  onSubmit: (name: string) => void
  onCancel: () => void
}

export function errorText(error: FormError, target?: string): string {
  if (error.kind === 'blank') return 'Enter a department name. A department can’t be added without one.'
  return `A department named “${error.name}” already exists. ${
    target ? `${target} keeps its current name. ` : ''
  }Choose a different name.`
}

export function DepartmentForm({ target, initialValue, error, pending, onSubmit, onCancel }: Props) {
  const id = useId()
  const [value, setValue] = useState(initialValue)
  const renaming = target !== undefined

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit(value)
  }

  return (
    <section className="card stack form-panel" aria-label={renaming ? 'Rename department' : 'Add department'}>
      <h2 className="text-xl">{renaming ? `Rename ${target}` : 'Add department'}</h2>
      <form noValidate onSubmit={submit}>
        <div className="field">
          <label htmlFor={`${id}-name`}>Department name</label>
          <input
            className="input"
            id={`${id}-name`}
            value={value}
            autoComplete="off"
            autoFocus
            onChange={(e) => setValue(e.target.value)}
            aria-describedby={`${id}-hint${error ? ` ${id}-err` : ''}`}
            aria-invalid={error ? true : undefined}
          />
          <div className="field-hint" id={`${id}-hint`}>
            Departments are one flat list, so there is no parent to choose.
          </div>
          {error && (
            <div className="field-error" id={`${id}-err`} role="alert">
              {errorText(error, target)}
            </div>
          )}
        </div>
        <div className="form-row">
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? 'Saving…' : renaming ? 'Save name' : 'Add department'}
          </button>
          <button className="btn btn-secondary" type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}
