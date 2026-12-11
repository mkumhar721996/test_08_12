export const SEVERITIES = ['Critical', 'Major', 'Minor', 'Trivial'] as const;
export const PRIORITIES = ['High', 'Medium', 'Low'] as const;

export type Severity = (typeof SEVERITIES)[number];
export type Priority = (typeof PRIORITIES)[number];

export interface CreateDefectInput {
  title: string;
  description: string;
  componentId: string;
  severity: Severity | null;
  priority: Priority | null;
}

export interface Defect extends CreateDefectInput {
  id: string;
  number: number;
  /** Display label, "<project> / <component>". */
  component: string;
  createdAt: string;
}

export interface DefectComponent {
  id: string;
  project: string;
  name: string;
}
