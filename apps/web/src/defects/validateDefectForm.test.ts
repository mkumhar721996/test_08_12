import { describe, it, expect } from 'vitest'
import { validateDefectForm } from './validateDefectForm'

describe('validateDefectForm', () => {
  it('flags every empty required field', () => {
    expect(validateDefectForm({ title: '', description: ' ', componentId: '' })).toEqual({
      title: 'Title is required. Enter a value.',
      description: 'Description is required. Enter a value.',
      componentId: 'Project / component is required. Choose one.',
    })
  })

  it('returns no errors when all three are filled', () => {
    expect(validateDefectForm({ title: 'T', description: 'D', componentId: 'c1' })).toEqual({})
  })
})
