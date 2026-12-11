export function defectKey(number: number): string {
  return `DEF-${String(number).padStart(4, '0')}`
}
