import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DefectDetail from './DefectDetail'
import { getDefect, type Defect } from './api'

vi.mock('./api', () => ({ getDefect: vi.fn() }))

const defect: Defect = {
  id: 'u1',
  number: 141,
  title: "Payslip PDF shows last month's tax total",
  description: 'Open any payslip.\nThe PDF prints the October figure.',
  componentId: 'c1',
  component: 'Web App / Payslips',
  severity: 'Major',
  priority: 'High',
  createdAt: '2026-12-11T10:00:00.000Z',
}

describe('DefectDetail', () => {
  beforeEach(() => {
    vi.mocked(getDefect).mockReset()
  })
  afterEach(cleanup)

  it('shows the entered title, description and component (AC 7)', async () => {
    vi.mocked(getDefect).mockResolvedValue({ ok: true, defect })
    render(<DefectDetail id="u1" />)
    expect(await screen.findByRole('heading', { level: 1, name: defect.title })).toBeInTheDocument()
    expect(screen.getByText('Web App / Payslips')).toBeInTheDocument()
    expect(screen.getByText(/The PDF prints the October figure/)).toBeInTheDocument()
    expect(screen.getAllByText('DEF-0141').length).toBeGreaterThan(0)
  })

  it('shows severity Major and priority High (AC 8)', async () => {
    vi.mocked(getDefect).mockResolvedValue({ ok: true, defect })
    render(<DefectDetail id="u1" />)
    expect(await screen.findByText('Major')).toBeInTheDocument()
    expect(screen.getByText('High')).toBeInTheDocument()
  })

  it('shows Not set when none was chosen', async () => {
    vi.mocked(getDefect).mockResolvedValue({ ok: true, defect: { ...defect, severity: null, priority: null } })
    render(<DefectDetail id="u1" />)
    expect(await screen.findAllByText('Not set')).toHaveLength(2)
  })

  it('shows a busy skeleton while loading', () => {
    vi.mocked(getDefect).mockReturnValue(new Promise(() => {}))
    const { container } = render(<DefectDetail id="u1" />)
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
  })

  it('shows a retry alert when the load fails, and retries', async () => {
    vi.mocked(getDefect).mockResolvedValueOnce({ ok: false, kind: 'network' })
    render(<DefectDetail id="u1" />)
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not open this defect')
    vi.mocked(getDefect).mockResolvedValueOnce({ ok: true, defect })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: defect.title })).toBeInTheDocument()
  })

  it('says the defect was not found for a 404', async () => {
    vi.mocked(getDefect).mockResolvedValue({ ok: false, kind: 'not-found' })
    render(<DefectDetail id="u1" />)
    expect(await screen.findByRole('alert')).toHaveTextContent('not found')
  })
})
