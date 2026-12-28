
import {
  AuthError,
  backendRequest,
  endSessionHere,
  refreshAccessToken,
} from '../../../../../app/auth/services/authApi.ts'

import {
  getAccessToken,
} from '../../../../../app/auth/services/authSession.ts'

import {
  getProgramLeadTrainingModules,
} from './program-lead-training-modules.service.ts'

import {
  getProgramLeadModuleSections,
} from './program-lead-module-sections.service.ts'

import type {
  ProgramLeadModuleSection,
} from './program-lead-module-sections.service.ts'

import type {
  ProgramLeadTrainingModule,
} from './program-lead-training-modules.service.ts'

export type LearningMaterialType = 'EBOOK' | 'SLIDES' | 'VIDEO'

export interface ProgramLeadLearningMaterial {
  id: string
  title: string
  description: string | null
  type: LearningMaterialType
  fileName: string | null
  fileSize: number | null
  mimeType: string | null
  externalUrl: string | null
  durationSeconds: number | null
  displayOrder: number
  isRequired: boolean
  isActive: boolean
  trainingModuleId: string
  createdAt: string
  updatedAt: string
}

export interface LearningMaterialPayload {
  trainingModuleId: string
  title: string
  description?: string
  type: LearningMaterialType
  file?: File
  externalUrl?: string
  durationSeconds?: number
  displayOrder?: number
}

export interface ProgramLeadLearningMaterialsData {
  modules: ProgramLeadTrainingModule[]
  materials: ProgramLeadLearningMaterial[]
  // Sections that have a PDF; null when they could not be loaded.
  sectionPdfs: ProgramLeadModuleSection[] | null
}

export interface DownloadedLearningMaterial {
  blob: Blob
  fileName: string
}

interface ApiListResponse<T> {
  data: T[]
  meta?: {
    total?: number
    page?: number
    limit?: number
    totalPages?: number
  }
}

const PAGE_SIZE = 100

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? '/backend'

const FILE_MIME_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

async function requestData<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await backendRequest<T>(path, init)

  return response.data
}

function unwrapPage<T>(
  response: ApiListResponse<T> | T[],
): { items: T[]; totalPages: number } {
  if (Array.isArray(response)) {
    return {
      items: response,
      totalPages: 1,
    }
  }

  if (!response || !Array.isArray(response.data)) {
    throw new Error(
      'The learning materials service returned an invalid response.',
    )
  }

  return {
    items: response.data,
    totalPages: response.meta?.totalPages ?? 1,
  }
}

async function getModuleMaterials(
  moduleId: string,
): Promise<ProgramLeadLearningMaterial[]> {
  const materials: ProgramLeadLearningMaterial[] = []

  let page = 1
  let totalPages = 1

  while (page <= totalPages) {
    const response = await requestData<
      ApiListResponse<ProgramLeadLearningMaterial> |
      ProgramLeadLearningMaterial[]
    >(
      `/emonc/learning-materials/module/${encodeURIComponent(moduleId)}?page=${page}&limit=${PAGE_SIZE}`,
    )

    const result = unwrapPage(response)

    materials.push(...result.items)

    totalPages = result.totalPages
    page += 1
  }

  return materials
}

/**
 * Retrieves all learning materials belonging to one training module.
 *
 * This is used by Module Library and other module-specific views.
 */
export async function getProgramLeadLearningMaterialsForModule(
  moduleId: string,
): Promise<ProgramLeadLearningMaterial[]> {
  if (!moduleId.trim()) {
    throw new Error(
      'A training module ID is required to load learning materials.',
    )
  }

  return getModuleMaterials(moduleId)
}

async function getSectionPdfs(
  modules: ProgramLeadTrainingModule[],
): Promise<ProgramLeadModuleSection[] | null> {
  try {
    const sections = await Promise.all(
      modules.map((module) => getProgramLeadModuleSections(module.id)),
    )

    return sections.flat().filter((section) => section.pdf)
  } catch {
    return null
  }
}

/**
 * Retrieves learning materials for all Program Lead training modules.
 */
export async function getProgramLeadLearningMaterialsData(): Promise<ProgramLeadLearningMaterialsData> {
  const modules = await getProgramLeadTrainingModules({
    includeCounts: false,
  })

  const [results, sectionPdfs] = await Promise.all([
    Promise.all(
      modules.map(async (module) => ({
        materials: await getProgramLeadLearningMaterialsForModule(
          module.id,
        ),
      })),
    ),
    getSectionPdfs(modules),
  ])

  return {
    modules,
    materials: results.flatMap((result) => result.materials),
    sectionPdfs,
  }
}

function buildFormData(
  payload: Partial<LearningMaterialPayload>,
): FormData {
  const formData = new FormData()

  if (payload.trainingModuleId !== undefined) {
    formData.append(
      'trainingModuleId',
      payload.trainingModuleId,
    )
  }

  if (payload.title !== undefined) {
    formData.append('title', payload.title)
  }

  if (payload.description !== undefined) {
    formData.append('description', payload.description)
  }

  if (payload.type !== undefined) {
    formData.append('type', payload.type)
  }

  if (payload.file) {
    formData.append('file', payload.file)
  }

  if (payload.externalUrl !== undefined) {
    formData.append('externalUrl', payload.externalUrl)
  }

  if (payload.durationSeconds !== undefined) {
    formData.append(
      'durationSeconds',
      String(payload.durationSeconds),
    )
  }

  if (payload.displayOrder !== undefined) {
    formData.append(
      'displayOrder',
      String(payload.displayOrder),
    )
  }

  return formData
}

export async function createProgramLeadLearningMaterial(
  payload: LearningMaterialPayload,
): Promise<ProgramLeadLearningMaterial> {
  return requestData<ProgramLeadLearningMaterial>(
    '/emonc/learning-materials',
    {
      method: 'POST',
      body: buildFormData(payload),
    },
  )
}

export async function updateProgramLeadLearningMaterial(
  id: string,
  payload: {
    title: string
    description?: string
    externalUrl?: string
    durationSeconds?: number
    displayOrder?: number
    file?: File
  },
): Promise<ProgramLeadLearningMaterial> {
  const path = `/emonc/learning-materials/${encodeURIComponent(id)}`

  if (payload.file) {
    return requestData<ProgramLeadLearningMaterial>(path, {
      method: 'PATCH',
      body: buildFormData(payload),
    })
  }

  const body = {
    title: payload.title,
    ...(payload.description !== undefined && {
      description: payload.description,
    }),
    ...(payload.externalUrl !== undefined && {
      externalUrl: payload.externalUrl,
    }),
    ...(payload.durationSeconds !== undefined && {
      durationSeconds: payload.durationSeconds,
    }),
    ...(payload.displayOrder !== undefined && {
      displayOrder: payload.displayOrder,
    }),
  }

  return requestData<ProgramLeadLearningMaterial>(path, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export async function deleteProgramLeadLearningMaterial(
  id: string,
): Promise<void> {
  await backendRequest(
    `/emonc/learning-materials/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
  )
}

function getFileExtension(
  fileName: string,
): string | null {
  const match = fileName.toLowerCase().match(/\.([a-z0-9]+)$/)

  return match?.[1] ?? null
}

function getDownloadFileName(
  disposition: string | null,
  fallback: string,
): string {
  if (!disposition) {
    return fallback
  }

  const encodedMatch = disposition.match(
    /filename\*=UTF-8''([^;]+)/i,
  )

  if (encodedMatch?.[1]) {
    try {
      return decodeURIComponent(
        encodedMatch[1].trim().replace(/^"|"$/g, ''),
      )
    } catch {
      // Fall back to the regular filename.
    }
  }

  const match = disposition.match(
    /filename="?([^";]+)"?/i,
  )

  return match?.[1]?.trim() || fallback
}

function identifyFileFormat(
  bytes: Uint8Array,
  expectedExtension: string | null,
): 'pdf' | 'ppt' | 'pptx' | 'docx' | null {
  const pdfSignature = new TextDecoder().decode(
    bytes.slice(0, 1024),
  )

  if (pdfSignature.includes('%PDF-')) {
    return 'pdf'
  }

  const signature = Array.from(bytes.slice(0, 8))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toLowerCase()

  if (signature.startsWith('d0cf11e0a1b11ae1')) {
    return 'ppt'
  }

  if (signature.startsWith('504b0304')) {
    if (expectedExtension === 'pptx') {
      return 'pptx'
    }

    if (expectedExtension === 'docx') {
      return 'docx'
    }
  }

  return null
}

async function getDownloadErrorMessage(
  response: Response,
): Promise<string> {
  try {
    const body = await response.json() as {
      message?: string | string[]
      details?: string[]
    }

    if (
      Array.isArray(body.details) &&
      body.details.length > 0
    ) {
      return body.details.join(', ')
    }

    if (Array.isArray(body.message)) {
      return body.message.join(', ')
    }

    if (typeof body.message === 'string') {
      return body.message
    }
  } catch {
    // Use the HTTP status message when the response is not JSON.
  }

  return `The learning material could not be retrieved (${response.status}).`
}

async function requestFile(
  path: string,
  originalFileName: string,
): Promise<DownloadedLearningMaterial> {
  const makeRequest = () => {
    const headers = new Headers({
      Accept: [
        'application/pdf',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/octet-stream',
      ].join(', '),
    })

    const token = getAccessToken()

    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    return fetch(`${BACKEND_URL}${path}`, {
      method: 'GET',
      headers,
    })
  }

  let response = await makeRequest()

  if (response.status === 401) {
    const refreshed = await refreshAccessToken()

    if (!refreshed) {
      endSessionHere()

      throw new AuthError(
        401,
        'Your session has expired. Please sign in again.',
      )
    }

    response = await makeRequest()
  }

  if (!response.ok) {
    const message = await getDownloadErrorMessage(response)

    throw new AuthError(response.status, message)
  }

  const contentType = (
    response.headers.get('content-type') ?? ''
  ).toLowerCase()

  if (
    contentType.includes('application/json') ||
    contentType.startsWith('text/')
  ) {
    throw new Error(
      'The server returned JSON or text instead of the uploaded file. The download endpoint is not returning the original file contents.',
    )
  }

  const bytes = new Uint8Array(
    await response.arrayBuffer(),
  )

  if (bytes.length === 0) {
    throw new Error(
      'The downloaded learning material is empty.',
    )
  }

  const expectedExtension = getFileExtension(originalFileName)
  const format = identifyFileFormat(
    bytes,
    expectedExtension,
  )

  if (!format) {
    throw new Error(
      'The server did not return a valid PDF, PPT, PPTX or DOCX file. No download was saved.',
    )
  }

  if (
    expectedExtension &&
    FILE_MIME_TYPES[expectedExtension] &&
    expectedExtension !== format
  ) {
    throw new Error(
      `The downloaded file content does not match the original .${expectedExtension} file. No download was saved.`,
    )
  }

  const fileName = getDownloadFileName(
    response.headers.get('content-disposition'),
    originalFileName,
  )

  return {
    blob: new Blob([bytes], {
      type: FILE_MIME_TYPES[format],
    }),
    fileName,
  }
}

export async function downloadProgramLeadLearningMaterial(
  id: string,
  fileName: string,
): Promise<DownloadedLearningMaterial> {
  return requestFile(
    `/emonc/learning-materials/${encodeURIComponent(id)}/download`,
    fileName,
  )
}
