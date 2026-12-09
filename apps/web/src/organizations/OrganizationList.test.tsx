import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, it, expect, vi } from 'vitest'
import OrganizationList from './OrganizationList'
import * as api from './organizationsApi'

vi.mock('./organizationsApi')

const ada = { fullName: 'Ada Lovelace', email: 'ada@x.org', phone: '555-0100' }

afterEach(() => vi.resetAllMocks())

describe('OrganizationList', () => {
  it('offers one "..." menu per returned row and none otherwise', async () => {
    vi.mocked(api.listOrganizations).mockResolvedValue([
      { id: 'A', name: 'Org A' },
      { id: 'C', name: 'Org C' },
    ])
    render(<OrganizationList />)
    expect(await screen.findByRole('button', { name: 'Actions for Org A' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Actions for Org C' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Actions for Org B' })).toBeNull()
  })

  it('opens the detail panel from the menu', async () => {
    vi.mocked(api.listOrganizations).mockResolvedValue([{ id: 'A', name: 'Org A' }])
    vi.mocked(api.getOrganization).mockResolvedValue({
      id: 'A',
      name: 'Org A',
      fundraisingConsultant: ada,
    })
    render(<OrganizationList />)
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for Org A' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'View details' }))
    expect(await screen.findByRole('heading', { name: 'Fundraising Consultant' })).toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
  })

  it('shows a skeleton while loading', () => {
    vi.mocked(api.listOrganizations).mockReturnValue(new Promise(() => {}))
    const { container } = render(<OrganizationList />)
    expect(container.querySelector('.skeleton')).not.toBeNull()
  })

  it('shows an empty state for an empty list', async () => {
    vi.mocked(api.listOrganizations).mockResolvedValue([])
    const { container } = render(<OrganizationList />)
    await screen.findByText('No organizations')
    expect(container.querySelector('.empty-state')).not.toBeNull()
  })

  it('shows an error alert on failure', async () => {
    vi.mocked(api.listOrganizations).mockRejectedValue(new Error('boom'))
    const { container } = render(<OrganizationList />)
    await screen.findByRole('alert')
    expect(container.querySelector('.alert-danger')).not.toBeNull()
  })
})
