export function normalizeCriterionId(value: string): string {
  const match = /^criterion-0*(\d+)$/.exec(value)
  return match ? `criterion-${Number.parseInt(match[1], 10)}` : value
}
