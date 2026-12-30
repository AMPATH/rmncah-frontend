import type { MenteeMaterial } from './mentee.service.ts'

export function sectionSlides(
  materials: MenteeMaterial[],
  sectionNumber: number,
  sectionTitle: string,
): MenteeMaterial | null {
  const slides = materials.filter((material) => material.hasFile && material.type !== 'Video')

  const numbered = slides.find((material) => {
    const match = material.title.match(/^section\s+(\d+)\s*:/i)
    return match !== null && Number(match[1]) === sectionNumber
  })
  if (numbered) return numbered

  const title = sectionTitle.trim().toLowerCase()
  const named = title ? slides.find((material) => material.title.toLowerCase().includes(title)) : undefined
  if (named) return named

  const perSection = slides.some((material) => /^section\s+\d+\s*:/i.test(material.title))
  return !perSection && slides.length === 1 ? slides[0] : null
}

export function materialSectionNumber(material: Pick<MenteeMaterial, 'title'>): number | null {
  const match = material.title.trim().match(/^section\s+(\d+)\s*:/i)
  return match ? Number(match[1]) : null
}
