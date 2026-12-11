export interface DefectFormValues {
  title: string
  description: string
  componentId: string
}

export type RequiredField = keyof DefectFormValues

export const REQUIRED_FIELDS: { id: RequiredField; label: string; kind: 'text' | 'choice' }[] = [
  { id: 'title', label: 'Title', kind: 'text' },
  { id: 'description', label: 'Description', kind: 'text' },
  { id: 'componentId', label: 'Project / component', kind: 'choice' },
]

export function validateDefectForm(values: DefectFormValues): Partial<Record<RequiredField, string>> {
  const errors: Partial<Record<RequiredField, string>> = {}
  for (const { id, label, kind } of REQUIRED_FIELDS) {
    if (values[id].trim() === '') {
      errors[id] = `${label} is required. ${kind === 'choice' ? 'Choose one.' : 'Enter a value.'}`
    }
  }
  return errors
}
