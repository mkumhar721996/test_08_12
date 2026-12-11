import { CreateDefectInput, PRIORITIES, SEVERITIES } from './defect.types';

export type DefectField = 'title' | 'description' | 'componentId' | 'severity' | 'priority';

export type ValidationResult =
  | { ok: true; value: CreateDefectInput }
  | { ok: false; errors: Partial<Record<DefectField, string>> };

const REQUIRED: { field: 'title' | 'description' | 'componentId'; message: string }[] = [
  { field: 'title', message: 'Title is required. Enter a value.' },
  { field: 'description', message: 'Description is required. Enter a value.' },
  { field: 'componentId', message: 'Project / component is required. Choose one.' },
];

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function level<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: 'severity' | 'priority',
  errors: Partial<Record<DefectField, string>>,
): T | null {
  const v = text(value);
  if (v === '') return null;
  if ((allowed as readonly string[]).includes(v)) return v as T;
  errors[field] = `${field === 'severity' ? 'Severity' : 'Priority'} must be one of ${allowed.join(', ')}.`;
  return null;
}

export function validateCreateDefect(body: unknown): ValidationResult {
  const input = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const errors: Partial<Record<DefectField, string>> = {};
  for (const { field, message } of REQUIRED) {
    if (text(input[field]) === '') errors[field] = message;
  }
  const severity = level(input.severity, SEVERITIES, 'severity', errors);
  const priority = level(input.priority, PRIORITIES, 'priority', errors);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title: text(input.title),
      description: text(input.description),
      componentId: text(input.componentId),
      severity,
      priority,
    },
  };
}
