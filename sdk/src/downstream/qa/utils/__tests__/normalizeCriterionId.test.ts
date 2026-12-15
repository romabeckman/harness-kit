import { describe, expect, it } from 'vitest'
import { normalizeCriterionId } from '../normalizeCriterionId'

describe('normalizeCriterionId', () => {
  it('removes leading zeroes from criterion identifiers', () => {
    expect(normalizeCriterionId('criterion-0007')).toBe('criterion-7')
    expect(normalizeCriterionId('criterion-0')).toBe('criterion-0')
  })

  it('preserves values outside the criterion identifier format', () => {
    expect(normalizeCriterionId('criterion-seven')).toBe('criterion-seven')
    expect(normalizeCriterionId('Criterion-0007')).toBe('Criterion-0007')
  })
})
