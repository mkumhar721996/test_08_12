import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, type Employee } from '../api/client'
import EmployeeFormPage from './EmployeeFormPage'

const { api, session } = vi.hoisted(() => ({
  api: {
    listDepartments: vi.fn(),
    listEmployees: vi.fn(),
    getEmployee: vi.fn(),
    createEmployee: vi.fn(),
    updateEmployee: vi.fn(),
  },
  session: { role: 'hr_admin' as string | null },
}))
vi.mock('../api/client', async (orig) => ({ ...(await orig<typeof import('../api/client')>()), api }))
vi.mock('../auth/session', () => ({ useSession: () => session }))

const existing: Employee = {
  id: 'e1',
  employeeNumber: 'EMP-1003',
  fullName: 'Priya Nair',
  jobTitle: 'Engineer',
  status: 'active',
  employmentType: 'full_time',
  startDate: '2021-06-01',
  endDate: null,
  department: { id: 'eng', name: 'Engineering' },
  manager: { id: 'm1', name: 'Tomasz' },
  workEmail: 'priya@example.com',
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/employees" element={<p>list page</p>} />
        <Route path="/employees/new" element={<EmployeeFormPage />} />
        <Route path="/employees/:id/edit" element={<EmployeeFormPage />} />
        <Route path="/employees/:id" element={<p>record page</p>} />
      </Routes>
    </MemoryRouter>,
  )

async function fillBasics(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Full name'), 'New Person')
  await user.type(screen.getByLabelText('Work email'), 'new@example.com')
  await user.type(screen.getByLabelText('Job title'), 'Analyst')
  await user.type(screen.getByLabelText('Start date'), '2024-01-15')
}

describe('EmployeeFormPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    session.role = 'hr_admin'
    api.listDepartments.mockResolvedValue([
      { id: 'eng', name: 'Engineering' },
      { id: 'fin', name: 'Finance' },
    ])
    api.listEmployees.mockResolvedValue([
      { id: 'e1', fullName: 'Priya Nair', status: 'active' },
      { id: 'm1', fullName: 'Tomasz', status: 'active' },
      { id: 'm2', fullName: 'Gone Person', status: 'left' },
    ])
    api.getEmployee.mockResolvedValue(existing)
  })

  it('does not save without a department and shows the error (AC 3)', async () => {
    const user = userEvent.setup()
    renderAt('/employees/new')
    await screen.findByRole('option', { name: 'Engineering' })
    await fillBasics(user)
    await user.click(screen.getByRole('button', { name: 'Create record' }))
    expect(api.createEmployee).not.toHaveBeenCalled()
    expect(screen.getAllByText(/choose a department/i).length).toBeGreaterThan(0)
  })

  it('creates a record with a department and manager, then opens it (AC 1)', async () => {
    const user = userEvent.setup()
    api.createEmployee.mockResolvedValue({ ...existing, id: 'new1' })
    renderAt('/employees/new')
    await screen.findByRole('option', { name: 'Engineering' })
    await fillBasics(user)
    await user.selectOptions(screen.getByLabelText(/Department/), 'Engineering')
    await user.selectOptions(screen.getByLabelText(/Manager/), 'Tomasz')
    await user.click(screen.getByRole('button', { name: 'Create record' }))
    await waitFor(() =>
      expect(api.createEmployee).toHaveBeenCalledWith({
        fullName: 'New Person',
        workEmail: 'new@example.com',
        jobTitle: 'Analyst',
        employmentType: 'full_time',
        startDate: '2024-01-15',
        departmentId: 'eng',
        managerId: 'm1',
      }),
    )
    expect(await screen.findByText('record page')).toBeInTheDocument()
  })

  it('sends no manager as null (AC 17)', async () => {
    const user = userEvent.setup()
    api.createEmployee.mockResolvedValue({ ...existing, id: 'new1' })
    renderAt('/employees/new')
    await screen.findByRole('option', { name: 'Engineering' })
    await fillBasics(user)
    await user.selectOptions(screen.getByLabelText(/Department/), 'Finance')
    await user.click(screen.getByRole('button', { name: 'Create record' }))
    await waitFor(() => expect(api.createEmployee).toHaveBeenCalledWith(expect.objectContaining({ managerId: null })))
  })

  it('shows the duplicate alert with the existing number (AC 15)', async () => {
    const user = userEvent.setup()
    api.createEmployee.mockRejectedValue(
      new ApiError(409, { code: 'duplicate_employee', existingId: 'e1', existingEmployeeNumber: 'EMP-1003', existingName: 'Priya Nair' }),
    )
    renderAt('/employees/new')
    await screen.findByRole('option', { name: 'Engineering' })
    await fillBasics(user)
    await user.selectOptions(screen.getByLabelText(/Department/), 'Engineering')
    await user.click(screen.getByRole('button', { name: 'Create record' }))
    expect(await screen.findByText('EMP-1003')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open existing record' })).toHaveAttribute('href', '/employees/e1')
    expect(screen.getByText(/already has a record/i, { selector: '.field-error' })).toBeInTheDocument()
  })

  it('edits with the current values, lists only other active managers, and saves changes (AC 2, 11, 12)', async () => {
    const user = userEvent.setup()
    api.updateEmployee.mockResolvedValue(existing)
    renderAt('/employees/e1/edit')
    expect(await screen.findByDisplayValue('Priya Nair')).toBeInTheDocument()
    expect(screen.getByLabelText(/Department/)).toHaveValue('eng')
    expect(screen.getByLabelText(/Manager/)).toHaveValue('m1')
    expect(screen.queryByRole('option', { name: 'Gone Person' })).not.toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'No manager' })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText(/Department/), 'Finance')
    await user.selectOptions(screen.getByLabelText(/Manager/), 'No manager')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() =>
      expect(api.updateEmployee).toHaveBeenCalledWith('e1', expect.objectContaining({ departmentId: 'fin', managerId: null })),
    )
    expect(screen.queryByRole('option', { name: 'Priya Nair' })).not.toBeInTheDocument()
  })

  it('blocks editing a left record (AC 10)', async () => {
    api.getEmployee.mockResolvedValue({ ...existing, status: 'left', endDate: '2025-09-30' })
    renderAt('/employees/e1/edit')
    expect(await screen.findByText("This record can't be edited")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View record' })).toHaveAttribute('href', '/employees/e1')
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
  })

  it('sends a non-HR user back to the list', () => {
    session.role = 'payroll_admin'
    renderAt('/employees/new')
    expect(screen.getByText('list page')).toBeInTheDocument()
  })
})
