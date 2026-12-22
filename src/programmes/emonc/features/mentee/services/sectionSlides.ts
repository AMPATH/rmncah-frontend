import type { MenteeMaterial } from './mentee.service.ts'

// Finds the slides that belong to a section. The PowerPoint import names
// them "Section 2: <section title> - slides"; older modules have one slides
// file for the whole module, which every section then opens.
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

// The section a material belongs to, from a title like "Section 2: ... - slides"
// (the PDF import and the modules seed name section slides this way).
export function materialSectionNumber(material: Pick<MenteeMaterial, 'title'>): number | null {
  const match = material.title.trim().match(/^section\s+(\d+)\s*:/i)
  return match ? Number(match[1]) : null
}
