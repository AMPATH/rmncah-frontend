
import {
  backendRequest,
} from '../../../../../app/auth/services/authApi.ts'

import {
  requestFile,
} from '../../mentee/services/mentee.service.ts'

import {
  getProgramLeadTrainingModules,
} from './program-lead-training-modules.service'

import type {
  ProgramLeadTrainingModule,
} from './program-lead-training-modules.service'

export interface ProgramLeadModuleSection {
  id: string
  trainingModuleId: string
  title: string
  description: string
  displayOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
  // The section's own PDF, which mentees read. Every active section needs
  // one before the module can be published.
  pdf: { fileName: string; fileSize: number | null } | null
}

// The largest section PDF the backend accepts.
export const SECTION_PDF_MAX_MB = 10
export const SECTION_PDF_MAX_BYTES = SECTION_PDF_MAX_MB * 1024 * 1024

export interface ModuleSectionPayload {
  trainingModuleId: string
  title: string
  description?: string
  displayOrder: number
}

interface ApiModuleSection {
  id: string
  trainingModuleId: string
  title: string
  description: string | null
  displayOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
  fileName?: string | null
  mimeType?: string | null
  fileSize?: number | null
}

interface ApiListResponse<T> {
  data: T
}

export interface ProgramLeadModuleSectionsData {
  modules: ProgramLeadTrainingModule[]
  sections: ProgramLeadModuleSection[]
}

async function requestData<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await backendRequest<T>(path, init)

  return response.data
}

function unwrapList<T>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return value as T[]
  }

  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>

    if (Array.isArray(record.data)) {
      return record.data as T[]
    }
  }

  throw new Error(
    'The module sections service returned an invalid list.',
  )
}

function normalizeSection(
  section: ApiModuleSection,
): ProgramLeadModuleSection {
  return {
    id: section.id,
    trainingModuleId: section.trainingModuleId,
    title: section.title,
    description: section.description ?? '',
    displayOrder: section.displayOrder,
    isActive: section.isActive,
    createdAt: section.createdAt,
    updatedAt: section.updatedAt,
    pdf: section.fileName
      ? { fileName: section.fileName, fileSize: section.fileSize ?? null }
      : null,
  }
}

/**
 * Retrieves sections belonging to one training module.
 */
export async function getProgramLeadModuleSections(
  trainingModuleId: string,
): Promise<ProgramLeadModuleSection[]> {
  if (!trainingModuleId.trim()) {
    throw new Error(
      'A training module ID is required to load module sections.',
    )
  }

  const response = await requestData<
    ApiListResponse<ApiModuleSection[]> |
    ApiModuleSection[]
  >(
    `/emonc/module-sections/module/${encodeURIComponent(trainingModuleId)}`,
  )

  return unwrapList<ApiModuleSection>(response).map(
    normalizeSection,
  )
}

/**
 * Retrieves sections for all Program Lead training modules.
 */
export async function getProgramLeadModuleSectionsData(): Promise<ProgramLeadModuleSectionsData> {
  const modules = await getProgramLeadTrainingModules({
    includeCounts: false,
  })

  const sectionGroups = await Promise.all(
    modules.map((module) =>
      getProgramLeadModuleSections(module.id),
    ),
  )

  return {
    modules,
    sections: sectionGroups.flat(),
  }
}

// Returns the new section's id.
export async function createProgramLeadModuleSection(
  payload: ModuleSectionPayload,
): Promise<string> {
  const section = await requestData<{ id?: string } | null>(
    '/emonc/module-sections',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )

  return section?.id ?? ''
}

// Checks a file before it is sent as a section PDF. Returns a message, or ''.
export function sectionPdfProblem(file: File): string {
  const isPdfFile =
    file.type === 'application/pdf' ||
    file.name.toLowerCase().endsWith('.pdf')

  if (!isPdfFile) return 'Choose a PDF file.'
  if (file.size === 0) return 'The PDF is empty.'

  if (file.size > SECTION_PDF_MAX_BYTES) {
    return `The PDF is ${(file.size / 1024 / 1024).toFixed(1)} MB, over the ${SECTION_PDF_MAX_MB} MB limit.`
  }

  return ''
}

// Attaches a PDF to a section, replacing any PDF it had.
export async function uploadProgramLeadSectionPdf(
  sectionId: string,
  file: File,
): Promise<void> {
  const problem = sectionPdfProblem(file)
  if (problem) throw new Error(problem)

  const body = new FormData()
  // The backend accepts only application/pdf.
  body.append(
    'file',
    file.type === 'application/pdf'
      ? file
      : new File([file], file.name, { type: 'application/pdf' }),
  )

  await requestData(`/emonc/module-sections/${encodeURIComponent(sectionId)}/pdf`, {
    method: 'POST',
    body,
  })
}

// The backend serves a section's PDF only once its module is published.
export function downloadProgramLeadSectionPdf(
  sectionId: string,
): Promise<Blob> {
  return requestFile(
    `/emonc/module-sections/${encodeURIComponent(sectionId)}/pdf/download`,
  )
}

export async function removeProgramLeadSectionPdf(
  sectionId: string,
): Promise<void> {
  await backendRequest(`/emonc/module-sections/${encodeURIComponent(sectionId)}/pdf`, {
    method: 'DELETE',
  })
}

export async function updateProgramLeadModuleSection(
  id: string,
  payload: Partial<
    Pick<
      ModuleSectionPayload,
      'title' | 'description' | 'displayOrder'
    >
  >,
): Promise<void> {
  await requestData(
    `/emonc/module-sections/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  )
}

export async function reorderProgramLeadModuleSections(
  sections: ProgramLeadModuleSection[],
): Promise<void> {
  await Promise.all(
    sections.map((section, index) =>
      updateProgramLeadModuleSection(section.id, {
        displayOrder: index + 1,
      }),
    ),
  )
}

export async function deleteProgramLeadModuleSection(
  id: string,
): Promise<void> {
  await backendRequest(
    `/emonc/module-sections/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
  )
}
