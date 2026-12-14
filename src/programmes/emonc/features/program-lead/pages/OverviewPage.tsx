
import { useEffect, useState } from 'react'
import { Button } from '@carbon/react'

import ProgramStatistics from '../components/dashboard/ProgramStatistics'
import ModuleStatusOverview from '../components/dashboard/ModuleStatusOverview'
import RecentModules from '../components/dashboard/RecentModules'
import ContentAttention from '../components/dashboard/ContentAttention'

import {
  getProgramLeadOverviewData,
  type ProgramLeadOverviewData,
} from '../services/program-lead-overview.service'

import type {
  ContentAttentionItem,
  ProgramLeadOverviewModule,
  ProgramLeadOverviewStatistics,
} from '../types/program-lead.types.ts'

import '../styles/program-lead-dashboard.scss'

interface OverviewPageProps {
  title: string
  onNavigate?: (path: string) => void
}

function OverviewPage({ title, onNavigate }: OverviewPageProps) {
  const [overview, setOverview] = useState<ProgramLeadOverviewData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true

    async function loadOverview() {
      const data = await getProgramLeadOverviewData()

      if (active) {
        setOverview(data)
        setLoading(false)
      }
    }

    void loadOverview()

    return () => {
      active = false
    }
  }, [refreshKey])

  const handleNavigate = (path: string) => {
    onNavigate?.(path)
  }

  const handleRefresh = () => {
    setLoading(true)
    setRefreshKey((current) => current + 1)
  }

  const curriculum = overview?.curriculum ?? null

  const curriculumStatistics: ProgramLeadOverviewStatistics = {
    totalModules: curriculum?.totalModules ?? null,
    publishedModules: curriculum?.publishedModules ?? null,
    draftModules: curriculum?.draftModules ?? null,
    totalSections: curriculum?.totalSections ?? null,
    totalMaterials: curriculum?.totalMaterials ?? null,
    modulesWithoutSections: curriculum?.modulesWithoutSections ?? null,
    modulesWithoutMaterials: curriculum?.modulesWithoutMaterials ?? null,
  }

  const recentModules: ProgramLeadOverviewModule[] =
    curriculum?.recentModules ?? []

  const contentAttentionItems: ContentAttentionItem[] = []

  if (
    curriculum?.modulesWithoutSections !== null &&
    curriculum?.modulesWithoutSections !== undefined
  ) {
    contentAttentionItems.push({
      id: 'modules-without-sections',
      title: 'Modules without active sections',
      count: curriculum.modulesWithoutSections,
      description: 'Modules that currently have no active sections',
      actionLabel: 'Manage sections',
      path: '/program-lead/module-sections',
    })
  }

  if (
    curriculum?.modulesWithoutMaterials !== null &&
    curriculum?.modulesWithoutMaterials !== undefined
  ) {
    contentAttentionItems.push({
      id: 'modules-without-materials',
      title: 'Modules without active learning materials',
      count: curriculum.modulesWithoutMaterials,
      description: 'Modules that currently have no active learning materials',
      actionLabel: 'Manage materials',
      path: '/program-lead/learning-materials',
    })
  }

  return (
    <div className="program-dashboard">
      <header className="program-dashboard__header">
        <div>
          <span className="program-dashboard__eyebrow">
            CURRICULUM MANAGEMENT
          </span>

          <h1>{title}</h1>

          <p>
            Manage EmONC training modules, organize module sections,
            and maintain learning materials for mentor training.
          </p>
        </div>
      </header>

      {!loading && (
        <div className="program-dashboard__refresh">
          <Button
            kind="ghost"
            size="sm"
            onClick={handleRefresh}
          >
            Refresh dashboard
          </Button>
        </div>
      )}

      {loading && (
        <p className="program-dashboard__status" role="status">
          Loading curriculum information…
        </p>
      )}

      {!loading && overview?.error && (
        <div className="program-dashboard__errors" role="alert">
          <p>Curriculum: {overview.error}</p>

          <Button
            kind="ghost"
            size="sm"
            onClick={handleRefresh}
          >
            Retry
          </Button>
        </div>
      )}

      {curriculum && (
        <section className="programme-curriculum">
          <div className="programme-curriculum__heading">
            <div>
              <h2>Curriculum overview</h2>
              <p>Training modules, sections and learning materials</p>
            </div>
          </div>

          <ProgramStatistics
            statistics={curriculumStatistics}
            onNavigate={handleNavigate}
          />

          <div className="program-dashboard__main-grid">
            <ModuleStatusOverview
              statistics={curriculumStatistics}
            />

            <ContentAttention
              items={contentAttentionItems}
              onNavigate={handleNavigate}
            />
          </div>

          {curriculum.unavailableModuleDetails > 0 && (
            <p className="program-dashboard__status" role="status">
              Detailed section or learning material information is
              unavailable for {curriculum.unavailableModuleDetails}{' '}
              module(s). Affected totals are not displayed.
            </p>
          )}

          <div className="program-dashboard__content-grid">
            <RecentModules
              modules={recentModules}
              onViewAll={() =>
                handleNavigate('/program-lead/training-modules')
              }
              emptyMessage="No training modules are available."
            />
          </div>
        </section>
      )}
    </div>
  )
}

export default OverviewPage
