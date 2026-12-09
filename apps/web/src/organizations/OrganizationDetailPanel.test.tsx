import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import OrganizationDetailPanel from './OrganizationDetailPanel'

const ada = { fullName: 'Ada Lovelace', email: 'ada@x.org', phone: '555-0100' }

describe('OrganizationDetailPanel', () => {
  it('shows the consultant section after the existing fields', () => {
    render(
      <OrganizationDetailPanel
        organization={{ id: 'A', name: 'Org A', fundraisingConsultant: ada }}
      />,
    )
    const name = screen.getByText('Org A')
    const heading = screen.getByRole('heading', { name: 'Fundraising Consultant' })
    expect(name.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('keeps the Edit and Delete buttons', () => {
    render(
      <OrganizationDetailPanel
        organization={{ id: 'A', name: 'Org A', fundraisingConsultant: ada }}
      />,
    )
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
  })

  it('omits the section when the API did not send the consultant', () => {
    render(<OrganizationDetailPanel organization={{ id: 'B', name: 'Org B' }} />)
    expect(screen.queryByText('Fundraising Consultant')).toBeNull()
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
  })
})
