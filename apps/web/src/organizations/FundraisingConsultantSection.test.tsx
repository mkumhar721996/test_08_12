import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import FundraisingConsultantSection from './FundraisingConsultantSection'

describe('FundraisingConsultantSection', () => {
  it('lists full name, email and phone with no edit controls', () => {
    render(
      <FundraisingConsultantSection
        consultant={{ fullName: 'Ada Lovelace', email: 'ada@x.org', phone: '555-0100' }}
      />,
    )
    expect(screen.getByRole('heading', { name: 'Fundraising Consultant' })).toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('Email').nextElementSibling).toHaveTextContent('ada@x.org')
    expect(screen.getByText('Phone').nextElementSibling).toHaveTextContent('555-0100')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('shows "Not on record" when email is missing', () => {
    render(
      <FundraisingConsultantSection
        consultant={{ fullName: 'Ada Lovelace', email: null, phone: '555-0100' }}
      />,
    )
    expect(screen.getByText('Email').nextElementSibling).toHaveTextContent('Not on record')
  })

  it('shows "Not on record" when phone is missing', () => {
    render(
      <FundraisingConsultantSection
        consultant={{ fullName: 'Ada Lovelace', email: 'ada@x.org', phone: null }}
      />,
    )
    expect(screen.getByText('Phone').nextElementSibling).toHaveTextContent('Not on record')
  })

  it('shows "Unassigned" in muted text when no consultant is assigned', () => {
    render(<FundraisingConsultantSection consultant={null} />)
    expect(screen.getByText('Unassigned')).toHaveClass('text-muted')
  })

  it('renders nothing when the consultant is not provided', () => {
    const { container } = render(<FundraisingConsultantSection consultant={undefined} />)
    expect(container).toBeEmptyDOMElement()
  })
})
