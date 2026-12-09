import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, type Employee } from '../api/client'
import EmployeeRecordPage from './EmployeeRecordPage'

const { api, session } = vi.hoisted(() => ({
  api: { getEmployee: vi.fn(), getMyEmployee: vi.fn(), getHistory: vi.fn() },
  session: { role: 'hr_admin' as string | null },
}))
vi.mock('../api/client', async (orig) => ({ ...(await orig<typeof import('../api/client')>()), api }))
vi.mock('../auth/session', () => ({ useSession: () => session }))

const hrView: Employee = {
  id: 'e1',
  employeeNumber: 'EMP-1003',
  fullName: 'Priya Nair',
  jobTitle: 'Senior software engineer',
  status: 'active',
  employmentType: 'full_time',
  startDate: '2021-06-01',
  endDate: null,
  department: { id: 'eng', name: 'Engineering' },
  manager: { id: 'm', name: 'Tomasz Wieczorek' },
  workEmail: 'priya@example.com',
  salary: 84000,
  bankAccount: 'Ending 4821',
  taxId: 'Ending 6120',
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/employees/:id" element={<EmployeeRecordPage />} />
        <Route path="/me" element={<EmployeeRecordPage />} />
      </Routes>
    </MemoryRouter>,
  )

describe('EmployeeRecordPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    session.role = 'hr_admin'
    api.getEmployee.mockResolvedValue(hrView)
    api.getHistory.mockResolvedValue([
      { field: 'manager', previousValue: 'Daniel Reyes', newValue: 'Tomasz Wieczorek', changedBy: 'Amara', changedAt: '2025-03-18T10:00:00Z' },
    ])
  })

  it('shows details with exactly one department and one manager, plus pay and history for HR (AC 4, 5, 8, 13)', async () => {
    renderAt('/employees/e1')
    expect(await screen.findByRole('heading', { name: 'Priya Nair' })).toBeInTheDocument()
    expect(screen.getByText('Senior software engineer')).toBeInTheDocument()
    expect(screen.getAllByText('Department')).toHaveLength(1)
    expect(screen.getAllByText('Manager')).toHaveLength(1)
    expect(screen.getByText('Pay and tax')).toBeInTheDocument()
    expect(await screen.findByText('Change history')).toBeInTheDocument()
    expect(await screen.findByText('Daniel Reyes')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /edit record/i })).toHaveAttribute('href', '/employees/e1/edit')
  })

  it('omits the Manager row when there is no manager (AC 18)', async () => {
    api.getEmployee.mockResolvedValue({ ...hrView, manager: null })
    api.getHistory.mockResolvedValue([])
    renderAt('/employees/e1')
    await screen.findByText('Department')
    expect(screen.queryByText('Manager')).not.toBeInTheDocument()
  })

  it('shows a left record as left with no edit control and the end date (AC 9, 10)', async () => {
    api.getEmployee.mockResolvedValue({ ...hrView, status: 'left', endDate: '2025-09-30' })
    renderAt('/employees/e1')
    expect(await screen.findByText('Left')).toBeInTheDocument()
    expect(screen.getByText('End date')).toBeInTheDocument()
    expect(screen.getByText(/can't be edited/i)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /edit record/i })).not.toBeInTheDocument()
  })

  it('gives payroll the details but no edit control and no history (AC 6, 7, 14)', async () => {
    session.role = 'payroll_admin'
    renderAt('/employees/e1')
    expect(await screen.findByText('Senior software engineer')).toBeInTheDocument()
    expect(screen.getByText('Pay and tax')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /edit record/i })).not.toBeInTheDocument()
    expect(screen.queryByText('Change history')).not.toBeInTheDocument()
    expect(api.getHistory).not.toHaveBeenCalled()
  })

  it('shows an employee their own record without pay fields (AC 23, 24)', async () => {
    session.role = 'employee'
    const { salary, bankAccount, taxId, workEmail, ...own } = hrView
    void salary, bankAccount, taxId, workEmail
    api.getMyEmployee.mockResolvedValue(own)
    renderAt('/me')
    expect(await screen.findByText('Senior software engineer')).toBeInTheDocument()
    expect(screen.getByText('Full-time')).toBeInTheDocument()
    expect(screen.getByText(/your own record/i)).toBeInTheDocument()
    expect(screen.queryByText('Salary')).not.toBeInTheDocument()
    expect(screen.queryByText('Bank account')).not.toBeInTheDocument()
    expect(screen.queryByText('Tax ID')).not.toBeInTheDocument()
    expect(screen.queryByText('Change history')).not.toBeInTheDocument()
  })

  it('shows skeletons while loading and a not-found state', async () => {
    api.getEmployee.mockReturnValue(new Promise(() => {}))
    const first = renderAt('/employees/e1')
    expect(first.container.querySelectorAll('.skeleton').length).toBeGreaterThan(0)
    first.unmount()

    api.getEmployee.mockRejectedValue(new ApiError(404, {}))
    renderAt('/employees/zzz')
    expect(await screen.findByText("We couldn't find that employee record")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to employees' })).toBeInTheDocument()
  })
})
