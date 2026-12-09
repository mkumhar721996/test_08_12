interface Props {
  name: string
  pending: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function DeleteDepartmentDialog({ name, pending, onConfirm, onCancel }: Props) {
  return (
    <>
      <div className="backdrop" onClick={onCancel} />
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-department-title">
        <div className="stack">
          <h2 className="text-xl" id="delete-department-title">
            Delete department
          </h2>
          <p className="text-muted">
            Delete “{name}”? It has no employees, so no employee record changes. This can’t be undone.
          </p>
          <div className="cluster">
            <button className="btn btn-danger" type="button" disabled={pending} onClick={onConfirm}>
              {pending ? 'Deleting…' : 'Delete department'}
            </button>
            <button className="btn btn-secondary" type="button" onClick={onCancel}>
              Keep department
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
