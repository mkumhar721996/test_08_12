import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DepartmentsPage } from './DepartmentsPage'
import * as api from './api'
import type { Department } from './api'

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  listDepartments: vi.fn(),
  createDepartment: vi.fn(),
  renameDepartment: vi.fn(),
  deleteDepartment: vi.fn(),
}))

const mocked = vi.mocked(api)
const seed = (): Department[] => [
  { id: '1', name: 'Engineering', employeeCount: 2 },
  { id: '2', name: 'Facilities', employeeCount: 0 },
  { id: '3', name: 'Finance', employeeCount: 1 },
  { id: '4', name: 'Sales', employeeCount: 0 },
]

let rows: Department[]

beforeEach(() => {
  vi.resetAllMocks()
  rows = seed()
  mocked.listDepartments.mockImplementation(async () => ({ departments: rows.map((r) => ({ ...r })), canManage: true }))
  mocked.createDepartment.mockImplementation(async (name) => {
    const d = { id: `n-${name}`, name, employeeCount: 0 }
    rows = [...rows, d].sort((a, b) => a.name.localeCompare(b.name))
    return d
  })
  mocked.renameDepartment.mockImplementation(async (id, name) => {
    rows = rows.map((r) => (r.id === id ? { ...r, name } : r))
    return rows.find((r) => r.id === id)!
  })
  mocked.deleteDepartment.mockImplementation(async (id) => {
    rows = rows.filter((r) => r.id !== id)
  })
})

// user-event is not a project dependency, so interactions go through fireEvent.
const user = {
  click: async (el: Element) => void fireEvent.click(el),
  clear: async (el: Element) => void fireEvent.change(el, { target: { value: '' } }),
  type: async (el: Element, text: string) =>
    void fireEvent.change(el, { target: { value: (el as HTMLInputElement).value + text } }),
}
const userEvent = { setup: () => user }

const duplicate = () => new api.ApiError(409, 'duplicate', 'name')

describe('DepartmentsPage', () => {
  it('shows loading skeletons, then the list with a count', async () => {
    render(<DepartmentsPage />)
    expect(document.querySelectorAll('.skeleton')).toHaveLength(5)
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(await screen.findByText('Engineering')).toBeInTheDocument()
    expect(screen.getByText('4 departments')).toBeInTheDocument()
  })

  it('adds a department (AC1)', async () => {
    const user = userEvent.setup()
    render(<DepartmentsPage />)
    await user.click(await screen.findByRole('button', { name: 'Add department' }))
    await user.type(screen.getByLabelText('Department name'), 'Legal')
    await user.click(document.querySelector('form [type=submit]')!)
    expect(await screen.findByText('Legal')).toBeInTheDocument()
    expect(mocked.createDepartment).toHaveBeenCalledWith('Legal')
    expect(screen.getByText('Department “Legal” added')).toBeInTheDocument()
  })

  it('renames a department (AC2)', async () => {
    const user = userEvent.setup()
    render(<DepartmentsPage />)
    await user.click(await screen.findByRole('button', { name: 'Rename Sales' }))
    const input = screen.getByLabelText('Department name')
    await user.clear(input)
    await user.type(input, 'Revenue')
    await user.click(screen.getByRole('button', { name: 'Save name' }))
    expect(await screen.findByText('Revenue')).toBeInTheDocument()
    expect(screen.getByText('Department renamed to “Revenue”')).toBeInTheDocument()
  })

  it('shows no parent control when adding (AC3)', async () => {
    const user = userEvent.setup()
    render(<DepartmentsPage />)
    await user.click(await screen.findByRole('button', { name: 'Add department' }))
    expect(screen.queryByLabelText(/parent/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
  })

  it('shows no parent control when renaming (AC4)', async () => {
    const user = userEvent.setup()
    render(<DepartmentsPage />)
    await user.click(await screen.findByRole('button', { name: 'Rename Sales' }))
    expect(screen.queryByLabelText(/parent/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(screen.getByLabelText('Department name')).toHaveValue('Sales')
  })

  it('offers no add or rename controls to a payroll admin, but lists everything (AC5, AC14)', async () => {
    mocked.listDepartments.mockResolvedValue({ departments: seed(), canManage: false })
    render(<DepartmentsPage />)
    expect(await screen.findByText('Engineering')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /add department/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /^rename/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /^delete/i })).toBeNull()
    expect(screen.getByText('4 departments')).toBeInTheDocument()
    expect(screen.getByText(/read-only for you/)).toBeInTheDocument()
  })

  it('blocks a blank name without calling the API (AC6, AC7)', async () => {
    const user = userEvent.setup()
    render(<DepartmentsPage />)
    await user.click(await screen.findByRole('button', { name: 'Add department' }))
    await user.type(screen.getByLabelText('Department name'), '   ')
    await user.click(document.querySelector('form [type=submit]')!)
    expect(mocked.createDepartment).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a department name.')
    expect(screen.getByLabelText('Department name')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getAllByRole('row')).toHaveLength(5)
  })

  it('shows a duplicate error and leaves the list unchanged (AC8, AC9)', async () => {
    mocked.createDepartment.mockRejectedValue(duplicate())
    const user = userEvent.setup()
    render(<DepartmentsPage />)
    await user.click(await screen.findByRole('button', { name: 'Add department' }))
    await user.type(screen.getByLabelText('Department name'), 'Finance')
    await user.click(document.querySelector('form [type=submit]')!)
    expect(await screen.findByRole('alert')).toHaveTextContent('A department named “Finance” already exists.')
    expect(screen.getAllByText('Finance')).toHaveLength(1)
  })

  it('keeps the original name when a rename is a duplicate (AC10)', async () => {
    mocked.renameDepartment.mockRejectedValue(duplicate())
    const user = userEvent.setup()
    render(<DepartmentsPage />)
    await user.click(await screen.findByRole('button', { name: 'Rename Sales' }))
    const input = screen.getByLabelText('Department name')
    await user.clear(input)
    await user.type(input, 'Finance')
    await user.click(screen.getByRole('button', { name: 'Save name' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sales keeps its current name.')
    expect(within(screen.getByRole('table')).getByText('Sales')).toBeInTheDocument()
  })

  it('offers delete only for departments without employees (AC11, AC12)', async () => {
    render(<DepartmentsPage />)
    expect(await screen.findByRole('button', { name: 'Delete Facilities' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete Engineering' })).toBeNull()
    expect(screen.getAllByText("Has employees, can't be deleted")).toHaveLength(2)
  })

  it('deletes after confirmation (AC13) and keeps the row on "Keep department"', async () => {
    const user = userEvent.setup()
    render(<DepartmentsPage />)
    await user.click(await screen.findByRole('button', { name: 'Delete Facilities' }))
    await user.click(screen.getByRole('button', { name: 'Keep department' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Facilities')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete Facilities' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete department' }))
    await waitFor(() => expect(screen.queryByText('Facilities')).toBeNull())
    expect(screen.getByText('Department “Facilities” deleted')).toBeInTheDocument()
  })

  it('shows the empty state with an add button for HR', async () => {
    rows = []
    render(<DepartmentsPage />)
    expect(await screen.findByText('No departments yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add department' })).toBeInTheDocument()
  })

  it('shows an error with a retry', async () => {
    const user = userEvent.setup()
    mocked.listDepartments.mockRejectedValueOnce(new Error('offline'))
    render(<DepartmentsPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load the departments.")
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Engineering')).toBeInTheDocument()
  })
})
