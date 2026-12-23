import { describe, expect, it } from 'vitest'

import { capPercentages, clampPercent } from './percent.ts'

describe('percentages', () => {
  it('keeps every percentage between 0 and 100', () => {
    expect(clampPercent(6267)).toBe(100)
    expect(clampPercent('62.67')).toBe(62.67)
    expect(clampPercent(-5)).toBe(0)
    expect(clampPercent('not a number')).toBe(0)
  })

  it('caps percentage fields at any depth of a report and leaves the rest alone', () => {
    const report = {
      summary: { averageProgressPercentage: 6267, totalModules: 13 },
      mentees: [{ name: 'Test Mentee', summary: { averageProgressPercentage: '45.5' }, modules: [{ progressPercentage: 150 }] }],
      notAPercentage: null,
      passPercentage: null,
    }
    expect(capPercentages(report)).toEqual({
      summary: { averageProgressPercentage: 100, totalModules: 13 },
      mentees: [{ name: 'Test Mentee', summary: { averageProgressPercentage: 45.5 }, modules: [{ progressPercentage: 100 }] }],
      notAPercentage: null,
      passPercentage: null,
    })
  })
})
