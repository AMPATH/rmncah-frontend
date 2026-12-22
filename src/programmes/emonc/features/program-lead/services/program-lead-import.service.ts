import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

import {
  createProgramLeadModuleSection,
  SECTION_PDF_MAX_BYTES,
  SECTION_PDF_MAX_MB,
  uploadProgramLeadSectionPdf,
} from './program-lead-module-sections.service.ts'
import { createProgramLeadLearningMaterial } from './program-lead-learning-materials.service.ts'

// Creates a draft module, its sections (each with its own PDF) and its videos
// from what the Program Lead confirmed in the PDF import.

// The largest PDF the backend accepts for one section.
export const MAX_UPLOAD_MB = SECTION_PDF_MAX_MB
export const MAX_UPLOAD_BYTES = SECTION_PDF_MAX_BYTES

export interface ImportPlan {
  title: string
  description: string
  durationMinutes: number | null
  // With no sections, the module gets one section named after it.
  sections: string[]
  // One PDF per section, in the same order.
  sectionPdfs: File[]
  videos: { title: string; url: string; minutes: number }[]
}

export interface ImportResult {
  moduleId: string
  sections: number
  videos: number
}

// Reports each step so the page can show progress.
export type ImportProgress = (step: string) => void

// A step failed after the module itself was created as a draft.
export class PartialImportError extends Error {
  readonly moduleId: string

  constructor(moduleId: string, step: string, cause: unknown) {
    const reason = cause instanceof Error ? cause.message : 'Something went wrong.'
    super(`The module was created as a draft, but ${step} failed: ${reason}`)
    this.name = 'PartialImportError'
    this.moduleId = moduleId
  }
}

export async function importModule(plan: ImportPlan, onProgress: ImportProgress = () => {}): Promise<ImportResult> {
  onProgress('Creating the module...')
  const response = await backendRequest<{ id: string }>('/emonc/training-modules', {
    method: 'POST',
    body: JSON.stringify({
      title: plan.title.trim(),
      description: plan.description.trim(),
      estimatedDurationMinutes: plan.durationMinutes ?? undefined,
    }),
  })
  const moduleId = response.data?.id
  if (!moduleId) throw new Error('The module was created, but its ID was not returned.')

  let step = 'adding the sections'
  try {
    return await addContent(moduleId, plan, onProgress, (current) => {
      step = current
    })
  } catch (error) {
    throw new PartialImportError(moduleId, step, error)
  }
}

async function addContent(
  moduleId: string,
  plan: ImportPlan,
  onProgress: ImportProgress,
  setStep: (step: string) => void,
): Promise<ImportResult> {
  const sections = plan.sections.length > 0 ? plan.sections : [plan.title.trim()]
  if (plan.sectionPdfs.length !== sections.length) {
    throw new Error('Each section needs its own PDF.')
  }

  for (const [index, title] of sections.entries()) {
    setStep(`adding the section "${title}"`)
    onProgress(`Adding section ${index + 1} of ${sections.length}...`)
    const sectionId = await createProgramLeadModuleSection({ trainingModuleId: moduleId, title, displayOrder: index + 1 })
    if (!sectionId) throw new Error('The section was created, but its ID was not returned.')

    setStep(`uploading the PDF for "${title}"`)
    onProgress(`Uploading the PDF for section ${index + 1} of ${sections.length}...`)
    await uploadProgramLeadSectionPdf(sectionId, plan.sectionPdfs[index])
  }

  let videos = 0
  for (const [index, video] of plan.videos.entries()) {
    setStep(`adding the video "${video.title.trim()}"`)
    onProgress(`Adding video ${index + 1} of ${plan.videos.length}...`)
    await createProgramLeadLearningMaterial({
      trainingModuleId: moduleId,
      title: video.title.trim(),
      type: 'VIDEO',
      externalUrl: video.url,
      durationSeconds: Math.round(video.minutes * 60),
      displayOrder: videos + 1,
    })
    videos += 1
  }

  return { moduleId, sections: sections.length, videos }
}
