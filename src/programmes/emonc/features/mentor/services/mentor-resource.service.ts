
import {
  AuthError,
  backendRequest,
  endSessionHere,
  refreshAccessToken,
} from '../../../../../app/auth/services/authApi.ts'
import { getAccessToken } from '../../../../../app/auth/services/authSession.ts'

import type { MentorLearningResource } from '../types/mentor.types.ts'

interface ApiCohort {
  id: string
  name: string
  status?: string
}

interface ApiModuleSection {
  id: string
  title: string
  description?: string | null
  displayOrder?: number
  fileName?: string | null
  fileSize?: number | string | null
}

interface ApiModuleAssignment {
  id: string
  cohortId: string
  trainingModule?: {
    id: string
    title: string
    description?: string | null
    sections?: ApiModuleSection[]
  } | null
}

interface ApiLearningMaterial {
  id: string
  title: string
  description: string | null
  type: 'EBOOK' | 'SLIDES' | 'VIDEO'
  fileUrl: string | null
  fileName: string | null
  fileSize: number | string | null
  externalUrl: string | null
  isActive: boolean
}

interface ApiPaginatedResponse<T> {
  data: T[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

interface MentorResourceModule {
  id: string
  title: string
  sections: ApiModuleSection[]
  // Whether one of the active cohorts has this module.
  inActiveCohort: boolean
}

export interface MentorLearningResourcesResult {
  resources: MentorLearningResource[]
  warnings: string[]
}

const PAGE_SIZE = 100
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? '/backend'

async function requestData<T>(path: string): Promise<T> {
  const response = await backendRequest<T>(path)
  return response.data
}

function formatFileSize(bytes: number | string | null): string {
  if (bytes === null || bytes === '') {
    return ''
  }

  const size = Number(bytes)

  if (!Number.isFinite(size) || size < 0) {
    return ''
  }

  if (size < 1024) {
    return `${size} B`
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function mapResourceType(
  type: ApiLearningMaterial['type'],
): MentorLearningResource['type'] {
  switch (type) {
    case 'EBOOK':
      return 'E-book'
    case 'SLIDES':
      return 'Slides'
    case 'VIDEO':
      return 'Video'
  }
}

async function getModuleMaterials(
  moduleId: string,
): Promise<ApiLearningMaterial[]> {
  const materials: ApiLearningMaterial[] = []
  let page = 1

  while (true) {
    const result = await requestData<
      ApiPaginatedResponse<ApiLearningMaterial>
    >(
      `/emonc/learning-materials/module/${encodeURIComponent(moduleId)}?page=${page}&limit=${PAGE_SIZE}&isActive=true`,
    )

    if (
      !result ||
      !Array.isArray(result.data) ||
      !result.meta ||
      !Number.isInteger(result.meta.totalPages) ||
      result.meta.totalPages < 0
    ) {
      throw new Error(
        'The learning materials endpoint returned an invalid paginated response.',
      )
    }

    materials.push(...result.data)

    if (page >= result.meta.totalPages) {
      break
    }

    page += 1
  }

  return materials
}

function mapMaterial(
  material: ApiLearningMaterial,
  module: MentorResourceModule,
): MentorLearningResource {
  const type = mapResourceType(material.type)

  return {
    id: material.id,
    title: material.title,
    description: material.description ?? '',
    type,
    moduleTitle: module.title,
    fileName: material.fileName ?? '',
    fileSize: formatFileSize(material.fileSize),
    externalUrl: type === 'Video' ? material.externalUrl ?? '' : '',
    // Uploads are kept in file storage now, so fileUrl is empty: a file
    // name means there is a file to download.
    downloadPath:
      type !== 'Video' &&
      [material.fileUrl, material.fileName].some(
        (value) => typeof value === 'string' && value.trim().length > 0,
      )
        ? `/emonc/learning-materials/${encodeURIComponent(material.id)}/download`
        : null,
    needsActiveCohort: false,
  }
}

// The PDFs of a module's sections. Sections without a file are left out.
function mapSections(module: MentorResourceModule): MentorLearningResource[] {
  return module.sections
    .filter((section) => section.fileName?.trim())
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((section) => ({
      id: section.id,
      title: section.title,
      description: section.description ?? '',
      type: 'Module section',
      moduleTitle: module.title,
      fileName: section.fileName ?? '',
      fileSize: formatFileSize(section.fileSize ?? null),
      externalUrl: '',
      downloadPath: module.inActiveCohort
        ? `/emonc/module-sections/${encodeURIComponent(section.id)}/pdf/download`
        : null,
      needsActiveCohort: !module.inActiveCohort,
    }))
}

export async function getMentorLearningResources(): Promise<MentorLearningResourcesResult> {
  const cohorts = await requestData<ApiCohort[]>('/emonc/cohorts/mine')

  if (!Array.isArray(cohorts)) {
    throw new Error('The cohorts endpoint returned an invalid response.')
  }

  if (cohorts.length === 0) {
    return {
      resources: [],
      warnings: [],
    }
  }

  const warnings: string[] = []

  const assignmentResults = await Promise.allSettled(
    cohorts.map((cohort) =>
      requestData<ApiModuleAssignment[]>(
        `/emonc/cohort-module-assignments/${encodeURIComponent(cohort.id)}/modules`,
      ),
    ),
  )

  const modules = new Map<string, MentorResourceModule>()

  assignmentResults.forEach((result, index) => {
    const cohort = cohorts[index]

    if (
      result.status === 'rejected' ||
      !Array.isArray(result.value)
    ) {
      warnings.push(
        `Assigned modules could not be loaded for cohort "${cohort.name}".`,
      )
      return
    }

    let invalidAssignments = 0

    result.value.forEach((assignment) => {
      const module = assignment.trainingModule

      if (
        typeof module?.id !== 'string' ||
        !module.id.trim() ||
        typeof module.title !== 'string' ||
        !module.title.trim()
      ) {
        invalidAssignments += 1
        return
      }

      modules.set(module.id, {
        id: module.id,
        title: module.title,
        sections: Array.isArray(module.sections) ? module.sections : [],
        inActiveCohort:
          cohort.status?.toUpperCase() === 'ACTIVE' ||
          (modules.get(module.id)?.inActiveCohort ?? false),
      })
    })

    if (invalidAssignments > 0) {
      warnings.push(
        `${invalidAssignments} module assignment(s) in cohort "${cohort.name}" contained incomplete module information.`,
      )
    }
  })

  if (modules.size === 0) {
    return {
      resources: [],
      warnings,
    }
  }

  const moduleList = Array.from(modules.values())

  const materialResults = await Promise.allSettled(
    moduleList.map(async (module) => ({
      module,
      materials: await getModuleMaterials(module.id),
    })),
  )

  const resourcesById = new Map<string, MentorLearningResource>()

  materialResults.forEach((result, index) => {
    mapSections(moduleList[index]).forEach((section) => resourcesById.set(section.id, section))

    if (result.status === 'rejected') {
      warnings.push(
        `Learning materials could not be loaded for module "${moduleList[index].title}".`,
      )
      return
    }

    result.value.materials.forEach((material) => {
      if (!material.isActive || resourcesById.has(material.id)) {
        return
      }

      resourcesById.set(
        material.id,
        mapMaterial(material, result.value.module),
      )
    })
  })

  return {
    resources: Array.from(resourcesById.values()),
    warnings,
  }
}

async function requestFile(path: string): Promise<Blob> {
  const makeRequest = () => {
    const token = getAccessToken()
    const headers = new Headers({
      Accept: 'application/octet-stream',
    })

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
    let message = `The learning material could not be retrieved (${response.status}).`
    let responseBody: unknown

    try {
      responseBody = await response.json()

      if (
        responseBody &&
        typeof responseBody === 'object'
      ) {
        const body = responseBody as {
          message?: string | string[]
          details?: string[]
        }

        if (Array.isArray(body.details) && body.details.length > 0) {
          message = body.details.join(', ')
        } else if (Array.isArray(body.message)) {
          message = body.message.join(', ')
        } else if (typeof body.message === 'string') {
          message = body.message
        }
      }
    } catch {
      // Keep the HTTP status message when the response is not JSON.
    }

    throw new AuthError(response.status, message, responseBody)
  }

  return response.blob()
}

export function downloadMentorLearningResource(downloadPath: string): Promise<Blob> {
  return requestFile(downloadPath)
}
