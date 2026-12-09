import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi } from 'vitest'
import App from './App'

vi.mock('./auth/session', () => ({ useSession: () => ({ role: 'hr_admin' }) }))
vi.mock('./api/client', () => ({
  api: { listEmployees: () => new Promise(() => {}), listDepartments: () => Promise.resolve([]) },
}))

describe('App', () => {
  it('opens the employee list from the root and shows its breadcrumb', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Employees' })).toBeInTheDocument()
    expect(screen.getByText('Settings / Employees')).toBeInTheDocument()
  })
})
