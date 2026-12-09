import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import App from './App'
import * as api from './organizations/organizationsApi'

vi.mock('./organizations/organizationsApi')

describe('App', () => {
  it('renders the organizations page', async () => {
    vi.mocked(api.listOrganizations).mockResolvedValue([])
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Organizations' })).toBeInTheDocument()
    expect(await screen.findByText('No organizations')).toBeInTheDocument()
  })
})
