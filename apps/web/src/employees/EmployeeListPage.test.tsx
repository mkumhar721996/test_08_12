import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EmployeeSummary } from '../api/client'
import EmployeeListPage from './EmployeeListPage'

const { api, session } = vi.hoisted(() => ({
  api: { listEmployees: vi.fn(), listDepartments: vi.fn() },
  session: { role: 'hr_admin' as string | null },
}))
vi.mock('../api/client', () => ({ api }))
vi.mock('../auth/session', () => ({ useSession: () => session }))

const person = (over: Partial<EmployeeSummary>): EmployeeSummary => ({
  id: 'e1',
  employeeNumber: 'EMP-1001',
  fullName: 'Priya Nair',
  jobTitle: 'Engineer',
  status: 'active',
  department: { id: 'eng', name: 'Engineering' },
  manager: { id: 'm', name: 'Tomasz' },
  ...over,
})

const rows = [
  person({}),
  person({ id: 'e2', fullName: 'Rafael Duarte', employeeNumber: 'EMP-1002', manager: null }),
  person({ id: 'e3', fullName: 'Sofia M', employeeNumber: 'EMP-1003', status: 'left' }),
]

const renderPage = () =>
  render(
    <MemoryRouter>
      <EmployeeListPage />
    </MemoryRouter>,
  )

describe('EmployeeListPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    session.role = 'hr_admin'
    api.listEmployees.mockResolvedValue(rows)
    api.listDepartments.mockResolvedValue([
      { id: 'eng', name: 'Engineering' },
      { id: 'fin', name: 'Finance' },
    ])
  })

  it('lists every employee with manager, status and a count (AC 19)', async () => {
    renderPage()
    expect(await screen.findByRole('link', { name: 'Priya Nair' })).toBeInTheDocument()
    expect(screen.getByText('Rafael Duarte')).toBeInTheDocument()
    expect(screen.getByText('None')).toBeInTheDocument()
    expect(screen.getByText('Left')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('3 employees')
  })

  it('lists every employee for a payroll admin, with no New employee control (AC 20, 7)', async () => {
    session.role = 'payroll_admin'
    renderPage()
    expect(await screen.findByText('Rafael Duarte')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /new employee/i })).not.toBeInTheDocument()
    expect(screen.getByText(/read-only for you/i)).toBeInTheDocument()
  })

  it('shows New employee to HR', async () => {
    renderPage()
    expect(await screen.findByRole('link', { name: /new employee/i })).toHaveAttribute('href', '/employees/new')
  })

  it('sends the department filter to the API (AC 21)', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Priya Nair')
    await user.selectOptions(screen.getByLabelText('Department'), 'Engineering')
    await waitFor(() => expect(api.listEmployees).toHaveBeenLastCalledWith({ department: 'eng', q: '' }))
  })

  it('sends the search term to the API (AC 22)', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Priya Nair')
    await user.type(screen.getByLabelText('Search employees'), 'priya')
    await waitFor(() => expect(api.listEmployees).toHaveBeenLastCalledWith({ department: '', q: 'priya' }))
  })

  it('shows skeletons while loading', () => {
    api.listEmployees.mockReturnValue(new Promise(() => {}))
    const { container } = renderPage()
    expect(container.querySelectorAll('.skeleton')).toHaveLength(5)
  })

  it('invites HR to create the first record when there are none', async () => {
    api.listEmployees.mockResolvedValue([])
    renderPage()
    expect(await screen.findByText('No employee records yet')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /new employee/i })).toHaveLength(2)
  })

  it('offers to clear filters when nothing matches', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Priya Nair')
    api.listEmployees.mockResolvedValue([])
    await user.selectOptions(screen.getByLabelText('Department'), 'Finance')
    expect(await screen.findByText('No employees match')).toBeInTheDocument()
    api.listEmployees.mockResolvedValue(rows)
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() => expect(api.listEmployees).toHaveBeenLastCalledWith({ department: '', q: '' }))
  })

  it('shows an error with a retry', async () => {
    const user = userEvent.setup()
    api.listEmployees.mockRejectedValueOnce(new Error('down'))
    renderPage()
    expect(await screen.findByText(/couldn't load the employee list/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Priya Nair')).toBeInTheDocument()
  })
})
