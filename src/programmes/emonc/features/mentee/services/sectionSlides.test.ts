import { describe, expect, it } from 'vitest'

import type { MenteeMaterial } from './mentee.service.ts'
import { materialSectionNumber, sectionSlides } from './sectionSlides.ts'

function material(id: string, title: string, type: MenteeMaterial['type'] = 'Slides', hasFile = true): MenteeMaterial {
  return { id, title, description: '', type, hasFile, fileName: `${id}.pdf`, externalUrl: null, duration: null, isRequired: true, completed: false, watched: 0 }
}

describe('sectionSlides', () => {
  const perSection = [material('a', 'Section 1: Recognition - slides'), material('b', 'Section 2: Management - slides'), material('v', 'NASG placement', 'Video', false)]

  it('picks the slides numbered for the section', () => {
    expect(sectionSlides(perSection, 2, 'Management')?.id).toBe('b')
  })

  it('falls back to the section title', () => {
    expect(sectionSlides([material('x', 'Management slides'), material('y', 'Referral slides')], 3, 'Referral')?.id).toBe('y')
  })

  it('opens the one module slides file for any section of an older module', () => {
    expect(sectionSlides([material('m', 'Postpartum haemorrhage - slides')], 2, 'Uterine inversion')?.id).toBe('m')
  })

  it('reads the section number from a material title', () => {
    expect(materialSectionNumber(material('a', 'Section 3: Referral - slides'))).toBe(3)
    expect(materialSectionNumber(material('b', 'PPH video'))).toBeNull()
  })

  it('finds nothing when a split module has no slides for the section', () => {
    expect(sectionSlides(perSection, 3, 'Referral')).toBeNull()
  })
})
