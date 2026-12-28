
import {
  getProgramLeadTrainingModules,
} from './program-lead-training-modules.service'

import type {
  ProgramLeadTrainingModule,
} from './program-lead-training-modules.service'

import {
  getProgramLeadModuleSections,
} from './program-lead-module-sections.service'

import type {
  ProgramLeadModuleSection,
} from './program-lead-module-sections.service'

import {
  getProgramLeadLearningMaterialsForModule,
} from './program-lead-learning-materials.service'

import type {
  ProgramLeadLearningMaterial,
} from './program-lead-learning-materials.service'

export type ModuleLibraryStatus =
  | 'Ready'
  | 'Draft'
  | 'Incomplete content'

export interface ModuleLibraryModule {
  id: string
  title: string
  description: string
  status: ModuleLibraryStatus
  sections: ProgramLeadModuleSection[]
  materials: ProgramLeadLearningMaterial[]
  // Active sections without a PDF; each needs one before publishing.
  sectionsMissingPdf: number
  isReady: boolean
}

function sortByDisplayOrder<
  T extends { displayOrder: number },
>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => a.displayOrder - b.displayOrder,
  )
}

function getModuleReadiness(
  module: ProgramLeadTrainingModule,
  isReady: boolean,
): ModuleLibraryStatus {
  if (module.status === 'Draft') {
    return 'Draft'
  }

  return isReady ? 'Ready' : 'Incomplete content'
}

async function buildModuleLibraryEntry(
  module: ProgramLeadTrainingModule,
): Promise<ModuleLibraryModule> {
  const [sections, materials] = await Promise.all([
    getProgramLeadModuleSections(module.id),
    getProgramLeadLearningMaterialsForModule(module.id),
  ])

  const activeSections = sortByDisplayOrder(
    sections.filter((section) => section.isActive),
  )

  const activeMaterials = sortByDisplayOrder(
    materials.filter((material) => material.isActive),
  )

  // Matches the backend's publishing rule; learning materials are optional.
  const sectionsMissingPdf = activeSections.filter(
    (section) => !section.pdf,
  ).length

  const isReady =
    activeSections.length > 0 &&
    sectionsMissingPdf === 0

  return {
    id: module.id,
    title: module.title,
    description: module.description,
    status: getModuleReadiness(module, isReady),
    sections: activeSections,
    materials: activeMaterials,
    sectionsMissingPdf,
    isReady,
  }
}

export async function getProgramLeadModuleLibrary(): Promise<
  ModuleLibraryModule[]
> {
  const modules = await getProgramLeadTrainingModules({
    includeCounts: false,
  })

  return Promise.all(
    modules.map(buildModuleLibraryEntry),
  )
}
