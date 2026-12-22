import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

export type TrainingModuleStatus = 'Draft' | 'Published'

export interface ProgramLeadTrainingModule {
  id: string
  title: string
  description: string
  learningObjectives: string | null
  estimatedDurationMinutes: number | null
  status: TrainingModuleStatus
  sectionsCount: number | null
  materialsCount: number | null
  createdAt: string
  updatedAt: string
  publishedAt: string | null
}

export interface TrainingModulePayload {
  title: string
  description: string
  learningObjectives?: string
  estimatedDurationMinutes?: number
}

interface ApiTrainingModule {
  id: string
  title: string
  description: string | null
  learningObjectives?: string | null
  estimatedDurationMinutes?: number | null
  status: string
  createdAt: string
  updatedAt: string
  publishedAt?: string | null
}

interface ApiContentItem {
  id: string
  isActive?: boolean
}

interface ApiListResponse<T> {
  data: T
  meta?: {
    total?: number
    page?: number
    limit?: number
    totalPages?: number
  }
}

const PAGE_SIZE = 100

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

  throw new Error('The training modules service returned an invalid list.')
}

function normalizeStatus(status: string): TrainingModuleStatus {
  const normalized = status.trim().toLowerCase()

  if (normalized === 'published') return 'Published'
  if (normalized === 'draft') return 'Draft'

  throw new Error(`Unsupported training module status: ${status}`)
}

async function requestData<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await backendRequest<T>(path, init)
  return response.data
}

async function getAllModules(): Promise<ApiTrainingModule[]> {
  const modules: ApiTrainingModule[] = []
  let page = 1
  let totalPages = 1

  while (page <= totalPages) {
    const response = await requestData<
      ApiListResponse<ApiTrainingModule[]> | ApiTrainingModule[]
    >(`/emonc/training-modules?page=${page}&limit=${PAGE_SIZE}`)

    const pageItems = unwrapList<ApiTrainingModule>(response)
    modules.push(...pageItems)

    if (
      !Array.isArray(response) &&
      response.meta?.totalPages !== undefined
    ) {
      totalPages = response.meta.totalPages
    } else {
      totalPages = pageItems.length === PAGE_SIZE ? page + 1 : page
    }

    page += 1
  }

  return modules
}

async function getModuleCounts(moduleId: string): Promise<{
  sectionsCount: number | null
  materialsCount: number | null
}> {
  const [sectionsResult, materialsResult] = await Promise.allSettled([
    requestData<unknown>(
      `/emonc/module-sections/module/${encodeURIComponent(moduleId)}`,
    ),
    requestData<unknown>(
      `/emonc/learning-materials/module/${encodeURIComponent(moduleId)}`,
    ),
  ])

  const sectionsCount =
    sectionsResult.status === 'fulfilled'
      ? unwrapList<ApiContentItem>(sectionsResult.value).filter(
          (item) => item.isActive !== false,
        ).length
      : null

  const materialsCount =
    materialsResult.status === 'fulfilled'
      ? unwrapList<ApiContentItem>(materialsResult.value).filter(
          (item) => item.isActive !== false,
        ).length
      : null

  return { sectionsCount, materialsCount }
}

export async function getProgramLeadTrainingModules(
  options: { includeCounts?: boolean } = {},
): Promise<ProgramLeadTrainingModule[]> {
  const { includeCounts = true } = options
  const modules = await getAllModules()

  return Promise.all(
    modules.map(async (module) => {
      const counts = includeCounts
        ? await getModuleCounts(module.id)
        : null

      return {
        id: module.id,
        title: module.title,
        description: module.description ?? '',
        learningObjectives: module.learningObjectives ?? null,
        estimatedDurationMinutes:
          module.estimatedDurationMinutes ?? null,
        status: normalizeStatus(module.status),
        sectionsCount: counts?.sectionsCount ?? null,
        materialsCount: counts?.materialsCount ?? null,
        createdAt: module.createdAt,
        updatedAt: module.updatedAt,
        publishedAt: module.publishedAt ?? null,
      }
    }),
  )
}

export async function createProgramLeadTrainingModule(
  payload: TrainingModulePayload,
): Promise<void> {
  await requestData('/emonc/training-modules', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateProgramLeadTrainingModule(
  id: string,
  payload: TrainingModulePayload,
): Promise<void> {
  await requestData(`/emonc/training-modules/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function publishProgramLeadTrainingModule(
  id: string,
): Promise<void> {
  await requestData(`/emonc/training-modules/${id}/publish`, {
    method: 'PATCH',
  })
}

export async function unpublishProgramLeadTrainingModule(
  id: string,
): Promise<void> {
  await requestData(`/emonc/training-modules/${id}/unpublish`, {
    method: 'PATCH',
  })
}

export async function deleteProgramLeadTrainingModule(
  id: string,
): Promise<void> {
  await backendRequest(`/emonc/training-modules/${id}`, {
    method: 'DELETE',
  })
}