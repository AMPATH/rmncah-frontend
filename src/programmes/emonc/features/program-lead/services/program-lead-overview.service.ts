
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

import type {
  ProgramLeadOverviewModule,
} from '../types/program-lead.types.ts'

interface ApiResponse<T> {
  data: T
  meta?: {
    total?: number
    page?: number
    limit?: number
    totalPages?: number
  }
}

interface ApiTrainingModule {
  id: string
  title: string
  description: string | null
  status: 'DRAFT' | 'PUBLISHED'
  createdAt: string
  updatedAt: string
}

interface ApiModuleSection {
  id: string
  title: string
  isActive: boolean
}

interface ApiLearningMaterial {
  id: string
  title: string
  isActive: boolean
}

export interface ProgramLeadCurriculumOverview {
  totalModules: number
  publishedModules: number
  draftModules: number
  totalSections: number | null
  totalMaterials: number | null
  modulesWithoutSections: number | null
  modulesWithoutMaterials: number | null
  unavailableModuleDetails: number
  recentModules: ProgramLeadOverviewModule[]
}

export interface ProgramLeadOverviewData {
  curriculum: ProgramLeadCurriculumOverview | null
  error: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function normalizeResponse<T>(response: unknown): ApiResponse<T> {
  let payload = response

  // Unwrap the standard backend response:
  // { success, requestId, message, data, timestamp }
  if (isRecord(payload) && 'data' in payload) {
    payload = payload.data
  }

  // Unwrap the paginated response:
  // { data: [...], meta: {...} }
  if (isRecord(payload) && 'data' in payload) {
    return {
      data: payload.data as T,
      meta: isRecord(payload.meta)
        ? {
            total: typeof payload.meta.total === 'number'
              ? payload.meta.total
              : undefined,
            page: typeof payload.meta.page === 'number'
              ? payload.meta.page
              : undefined,
            limit: typeof payload.meta.limit === 'number'
              ? payload.meta.limit
              : undefined,
            totalPages: typeof payload.meta.totalPages === 'number'
              ? payload.meta.totalPages
              : undefined,
          }
        : undefined,
    }
  }

  // Some endpoints, including module sections, return plain arrays.
  if (Array.isArray(payload)) {
    return {
      data: payload as T,
    }
  }

  throw new Error('The backend returned an invalid response.')
}

async function getData<T>(path: string): Promise<ApiResponse<T>> {
  const response: unknown = await backendRequest<unknown>(path)

  return normalizeResponse<T>(response)
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'Curriculum information could not be loaded.'
}

async function getAllPages<T>(path: string): Promise<T[]> {
  const pageSize = 100
  const records: T[] = []
  let page = 1
  let hasMorePages = true

  while (hasMorePages) {
    const separator = path.includes('?') ? '&' : '?'

    const response = await getData<T[]>(
      `${path}${separator}page=${page}&limit=${pageSize}`,
    )

    if (!Array.isArray(response.data)) {
      throw new Error('The backend returned an invalid list response.')
    }

    records.push(...response.data)

    if (response.meta?.totalPages !== undefined) {
      hasMorePages = page < response.meta.totalPages
    } else {
      hasMorePages = response.data.length === pageSize
    }

    page += 1
  }

  return records
}

async function getModuleDetails(
  module: ApiTrainingModule,
): Promise<ProgramLeadOverviewModule> {
  const [sectionsResult, materialsResult] = await Promise.allSettled([
    getData<ApiModuleSection[]>(
      `/emonc/module-sections/module/${encodeURIComponent(module.id)}`,
    ),
    getAllPages<ApiLearningMaterial>(
      `/emonc/learning-materials/module/${encodeURIComponent(module.id)}`,
    ),
  ])

  const sectionsCount =
    sectionsResult.status === 'fulfilled' &&
    Array.isArray(sectionsResult.value.data)
      ? sectionsResult.value.data.filter(
          (section) => section.isActive === true,
        ).length
      : null

  const materialsCount =
    materialsResult.status === 'fulfilled'
      ? materialsResult.value.filter(
          (material) => material.isActive === true,
        ).length
      : null

  return {
    id: module.id,
    title: module.title,
    description: module.description ?? '',
    status: module.status === 'PUBLISHED' ? 'Published' : 'Draft',
    sectionsCount,
    materialsCount,
    updatedAt: module.updatedAt,
  }
}

async function getCurriculumOverview(): Promise<ProgramLeadCurriculumOverview> {
  const modules = await getAllPages<ApiTrainingModule>(
    '/emonc/training-modules',
  )

  const detailedModules = await Promise.all(
    modules.map(getModuleDetails),
  )

  const publishedModules = detailedModules.filter(
    (module) => module.status === 'Published',
  ).length

  const draftModules = detailedModules.filter(
    (module) => module.status === 'Draft',
  ).length

  const allSectionCountsAvailable = detailedModules.every(
    (module) => module.sectionsCount !== null,
  )

  const allMaterialCountsAvailable = detailedModules.every(
    (module) => module.materialsCount !== null,
  )

  const totalSections = allSectionCountsAvailable
    ? detailedModules.reduce(
        (total, module) => total + (module.sectionsCount ?? 0),
        0,
      )
    : null

  const totalMaterials = allMaterialCountsAvailable
    ? detailedModules.reduce(
        (total, module) => total + (module.materialsCount ?? 0),
        0,
      )
    : null

  const unavailableModuleDetails = detailedModules.filter(
    (module) =>
      module.sectionsCount === null ||
      module.materialsCount === null,
  ).length

  return {
    totalModules: modules.length,
    publishedModules,
    draftModules,
    totalSections,
    totalMaterials,
    modulesWithoutSections: allSectionCountsAvailable
      ? detailedModules.filter(
          (module) => module.sectionsCount === 0,
        ).length
      : null,
    modulesWithoutMaterials: allMaterialCountsAvailable
      ? detailedModules.filter(
          (module) => module.materialsCount === 0,
        ).length
      : null,
    unavailableModuleDetails,
    recentModules: [...detailedModules]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() -
          new Date(a.updatedAt).getTime(),
      )
      .slice(0, 5),
  }
}

export async function getProgramLeadOverviewData(): Promise<ProgramLeadOverviewData> {
  try {
    const curriculum = await getCurriculumOverview()

    return {
      curriculum,
      error: null,
    }
  } catch (error) {
    return {
      curriculum: null,
      error: getErrorMessage(error),
    }
  }
}
