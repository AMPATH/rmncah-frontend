
import {
  backendRequest,
} from '../../../../../app/auth/services/authApi.ts'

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
}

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

export async function createProgramLeadModuleSection(
  payload: ModuleSectionPayload,
): Promise<void> {
  await requestData('/emonc/module-sections', {
    method: 'POST',
    body: JSON.stringify(payload),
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
