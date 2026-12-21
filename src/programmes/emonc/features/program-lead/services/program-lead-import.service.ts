import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

import { createProgramLeadModuleSection } from './program-lead-module-sections.service.ts'
import { createProgramLeadLearningMaterial } from './program-lead-learning-materials.service.ts'

// Creates a draft module, its sections and its materials from what the
// Program Lead confirmed in the PowerPoint import.

// The largest slide file the backend accepts: 5 MB unless the backend's
// LEARNING_MATERIAL_MAX_MB is raised, with VITE_EMONC_MAX_UPLOAD_MB set to match.
export const MAX_UPLOAD_MB = Number(import.meta.env.VITE_EMONC_MAX_UPLOAD_MB ?? 5) || 5
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024

export interface ImportPlan {
  title: string
  description: string
  durationMinutes: number | null
  sections: string[]
  // One file for the module, or one per section.
  slides: { file: File; title: string }[]
  videos: { title: string; url: string; minutes: number }[]
}

export interface ImportResult {
  moduleId: string
  sections: number
  materials: number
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
  for (const [index, title] of sections.entries()) {
    onProgress(`Adding section ${index + 1} of ${sections.length}...`)
    await createProgramLeadModuleSection({ trainingModuleId: moduleId, title, displayOrder: index + 1 })
  }

  let materials = 0
  for (const [index, slides] of plan.slides.entries()) {
    setStep(`uploading "${slides.title}"`)
    onProgress(plan.slides.length > 1 ? `Uploading slides ${index + 1} of ${plan.slides.length}...` : 'Uploading the slides...')
    await createProgramLeadLearningMaterial({
      trainingModuleId: moduleId,
      title: slides.title,
      description: 'Training slides.',
      type: 'SLIDES',
      file: slides.file,
      displayOrder: materials + 1,
    })
    materials += 1
  }

  for (const [index, video] of plan.videos.entries()) {
    setStep(`adding the video "${video.title.trim()}"`)
    onProgress(`Adding video ${index + 1} of ${plan.videos.length}...`)
    await createProgramLeadLearningMaterial({
      trainingModuleId: moduleId,
      title: video.title.trim(),
      type: 'VIDEO',
      externalUrl: video.url,
      durationSeconds: Math.round(video.minutes * 60),
      displayOrder: materials + 1,
    })
    materials += 1
  }

  return { moduleId, sections: sections.length, materials }
}
