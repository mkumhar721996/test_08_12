import { Icon } from './Icon'
import type { Department } from './api'

interface Props {
  departments: Department[]
  canManage: boolean
  onRename: (department: Department) => void
  onDelete: (department: Department) => void
}

const employeesLabel = (n: number) => (n === 0 ? 'No employees' : n === 1 ? '1 employee' : `${n} employees`)

export function DepartmentsTable({ departments, canManage, onRename, onDelete }: Props) {
  return (
    <div className="table-wrap card card-flush">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Department</th>
            <th scope="col">Employees</th>
            {canManage && (
              <th scope="col" className="col-actions">
                Actions
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {departments.map((d) => (
            <tr key={d.id}>
              <td>
                <span className="dept-name">{d.name}</span>
              </td>
              <td>{d.employeeCount ? employeesLabel(d.employeeCount) : <span className="text-muted">No employees</span>}</td>
              {canManage && (
                <td>
                  <div className="row-actions">
                    <button className="btn btn-secondary" type="button" aria-label={`Rename ${d.name}`} onClick={() => onRename(d)}>
                      Rename
                    </button>
                    {d.employeeCount === 0 ? (
                      <button className="btn btn-secondary" type="button" aria-label={`Delete ${d.name}`} onClick={() => onDelete(d)}>
                        <Icon name="trash" />
                        Delete
                      </button>
                    ) : (
                      <span className="text-muted">Has employees, can't be deleted</span>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
