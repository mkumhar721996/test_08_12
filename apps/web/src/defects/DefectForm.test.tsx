import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DefectForm from './DefectForm'
import { createDefect, listComponents } from './api'

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  createDefect: vi.fn(),
  listComponents: vi.fn(),
}))

const created = {
  id: 'u1',
  number: 141,
  title: 'T',
  description: 'D',
  componentId: 'c1',
  component: 'Web App / Payslips',
  severity: null,
  priority: null,
  createdAt: '2026-12-11T00:00:00.000Z',
}

const user = {
  type: async (el: HTMLElement, text: string) => {
    await act(async () => {
      fireEvent.change(el, { target: { value: text } })
    })
  },
  selectOptions: async (el: HTMLElement, value: string) => {
    await act(async () => {
      fireEvent.change(el, { target: { value } })
    })
  },
  click: async (el: HTMLElement) => {
    await act(async () => {
      fireEvent.click(el)
    })
  },
}

async function setup() {
  const onCreated = vi.fn()
  render(<DefectForm onCreated={onCreated} />)
  await screen.findByRole('option', { name: 'Payslips' })
  return { user, onCreated }
}

describe('DefectForm', () => {
  afterEach(cleanup)

  beforeEach(() => {
    vi.mocked(createDefect).mockReset()
    vi.mocked(listComponents).mockResolvedValue([
      { id: 'c1', project: 'Web App', name: 'Payslips' },
      { id: 'c2', project: 'Payroll Worker', name: 'Payroll runs' },
    ])
  })

  it('creates the defect with title, description and component only (AC 1, 3, 6)', async () => {
    vi.mocked(createDefect).mockResolvedValue({ ok: true, defect: created })
    const { user, onCreated } = await setup()
    await user.type(screen.getByLabelText(/^Title/), 'T')
    await user.type(screen.getByLabelText(/^Description/), 'D')
    await user.selectOptions(screen.getByLabelText(/^Project \/ component/), 'c1')
    await user.click(screen.getByRole('button', { name: 'Create defect' }))
    expect(createDefect).toHaveBeenCalledWith({ title: 'T', description: 'D', componentId: 'c1', severity: null, priority: null })
    expect(onCreated).toHaveBeenCalledWith(created)
  })

  it('sends the chosen severity and priority (AC 8)', async () => {
    vi.mocked(createDefect).mockResolvedValue({ ok: true, defect: created })
    const { user } = await setup()
    await user.type(screen.getByLabelText(/^Title/), 'T')
    await user.type(screen.getByLabelText(/^Description/), 'D')
    await user.selectOptions(screen.getByLabelText(/^Project \/ component/), 'c1')
    await user.selectOptions(screen.getByLabelText('Severity'), 'Major')
    await user.selectOptions(screen.getByLabelText('Priority'), 'High')
    await user.click(screen.getByRole('button', { name: 'Create defect' }))
    expect(createDefect).toHaveBeenCalledWith(expect.objectContaining({ severity: 'Major', priority: 'High' }))
  })

  it('offers the four severities and three priorities (AC 4, 5)', async () => {
    await setup()
    expect(within(screen.getByLabelText('Severity')).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Not set',
      'Critical',
      'Major',
      'Minor',
      'Trivial',
    ])
    expect(within(screen.getByLabelText('Priority')).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Not set',
      'High',
      'Medium',
      'Low',
    ])
  })

  it.each(['Title', 'Description', 'Project / component'])('does not submit when %s is empty (AC 2)', async (label) => {
    const { user } = await setup()
    if (label !== 'Title') await user.type(screen.getByLabelText(/^Title/), 'T')
    if (label !== 'Description') await user.type(screen.getByLabelText(/^Description/), 'D')
    if (label !== 'Project / component') await user.selectOptions(screen.getByLabelText(/^Project \/ component/), 'c1')
    await user.click(screen.getByRole('button', { name: 'Create defect' }))
    expect(createDefect).not.toHaveBeenCalled()
  })

  it('shows a message next to each empty required field (AC 9)', async () => {
    const { user } = await setup()
    await user.click(screen.getByRole('button', { name: 'Create defect' }))
    expect(screen.getByLabelText(/^Title/)).toHaveAccessibleDescription(/Title is required/)
    expect(screen.getByLabelText(/^Description/)).toHaveAccessibleDescription(/Description is required/)
    expect(screen.getByLabelText(/^Project \/ component/)).toHaveAccessibleDescription(/Project \/ component is required/)
  })

  it('shows a summary at the top listing the empty fields (AC 10)', async () => {
    const { user } = await setup()
    await user.type(screen.getByLabelText(/^Title/), 'T')
    await user.click(screen.getByRole('button', { name: 'Create defect' }))
    const summary = screen.getByRole('alert')
    expect(within(summary).getByText(/The defect was not created. 2 required fields are empty/)).toBeInTheDocument()
    expect(within(summary).getByRole('link', { name: 'Description is empty' })).toBeInTheDocument()
    expect(within(summary).getByRole('link', { name: 'Project / component is empty' })).toBeInTheDocument()
    expect(summary).toHaveFocus()
  })

  it('clears a field error once it is filled', async () => {
    const { user } = await setup()
    await user.click(screen.getByRole('button', { name: 'Create defect' }))
    await user.type(screen.getByLabelText(/^Title/), 'T')
    expect(screen.queryByText('Title is required. Enter a value.')).not.toBeInTheDocument()
    expect(within(screen.getByRole('alert')).getByText(/2 required fields are empty/)).toBeInTheDocument()
  })

  it('keeps what was typed and says nothing was saved when the server cannot be reached', async () => {
    vi.mocked(createDefect).mockResolvedValue({ ok: false, kind: 'network' })
    const { user, onCreated } = await setup()
    await user.type(screen.getByLabelText(/^Title/), 'T')
    await user.type(screen.getByLabelText(/^Description/), 'D')
    await user.selectOptions(screen.getByLabelText(/^Project \/ component/), 'c1')
    await user.click(screen.getByRole('button', { name: 'Create defect' }))
    expect(await screen.findByText('The defect was not saved')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Title/)).toHaveValue('T')
    expect(onCreated).not.toHaveBeenCalled()
  })
})
