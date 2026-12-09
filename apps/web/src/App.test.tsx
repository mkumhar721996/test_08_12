import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import App from './App'

vi.mock('./departments/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./departments/api')>()),
  listDepartments: vi.fn().mockResolvedValue({ departments: [], canManage: true }),
}))

describe('App', () => {
  it('renders the departments heading', async () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Departments' })).toBeInTheDocument()
    expect(await screen.findByText('No departments yet')).toBeInTheDocument()
  })
})
