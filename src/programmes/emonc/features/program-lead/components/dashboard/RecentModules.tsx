
import { Button, Tag } from '@carbon/react'
import { ArrowRight } from '@carbon/icons-react'

import type {
  ProgramLeadOverviewModule,
} from '../../types/program-lead.types.ts'

interface RecentModulesProps {
  modules: ProgramLeadOverviewModule[]
  onViewAll?: () => void
  emptyMessage?: string
}

function RecentModules({
  modules,
  onViewAll,
  emptyMessage = 'No training modules are available.',
}: RecentModulesProps) {
  function getStatusType(
    status: ProgramLeadOverviewModule['status'],
  ) {
    return status === 'Published' ? 'green' as const : 'gray' as const
  }

  return (
    <section className="recent-modules">
      <div className="recent-modules__header">
        <div>
          <h2>Recent training modules</h2>
          <p>Recently updated EmONC training modules</p>
        </div>

        {onViewAll && (
          <Button
            kind="ghost"
            size="sm"
            renderIcon={ArrowRight}
            onClick={onViewAll}
          >
            View all
          </Button>
        )}
      </div>

      <div className="recent-modules__list">
        {modules.length === 0 ? (
          <p className="program-dashboard__empty">
            {emptyMessage}
          </p>
        ) : (
          modules.map((module) => (
            <article
              className="recent-modules__item"
              key={module.id}
            >
              <div className="recent-modules__main">
                <div className="recent-modules__identity">
                  <span className="recent-modules__id">
                    {module.id}
                  </span>

                  <Tag type={getStatusType(module.status)}>
                    {module.status}
                  </Tag>
                </div>

                <h3>{module.title}</h3>

                <p>
                  {module.description || 'EmONC training module'}
                </p>

                <div className="recent-modules__metadata">
                  <span>
                    {module.sectionsCount === null
                      ? 'Sections unavailable'
                      : `${module.sectionsCount} active sections`}
                  </span>

                  <span>
                    {module.materialsCount === null
                      ? 'Materials unavailable'
                      : `${module.materialsCount} active materials`}
                  </span>

                  <span>
                    Updated{' '}
                    {Number.isNaN(new Date(module.updatedAt).getTime())
                      ? 'date unavailable'
                      : new Date(module.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  )
}

export default RecentModules
