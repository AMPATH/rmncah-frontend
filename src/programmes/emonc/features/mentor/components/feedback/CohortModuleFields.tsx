import { useEffect, useState } from 'react'
import { Select, SelectItem } from '@carbon/react'

import { getCohortModules } from '../../services/mentor-cohort-manage.service.ts'
import type { CohortModule } from '../../services/mentor-cohort-manage.service.ts'
import type { SupportCohort } from '../../services/mentor-support.service'

interface CohortModuleFieldsProps {
  cohorts: SupportCohort[]
  assignmentId: string
  cohortId: string
  moduleId: string
  optional?: boolean
  onChange: (cohortId: string, moduleId: string) => void
}

// Choose a cohort, then one of the modules given to it.
function CohortModuleFields({ cohorts, assignmentId, cohortId, moduleId, optional, onChange }: CohortModuleFieldsProps) {
  // The modules are null when they could not be loaded.
  const [loaded, setLoaded] = useState<{ cohortId: string; modules: CohortModule[] | null } | null>(null)

  useEffect(() => {
    if (!cohortId) return
    let cancelled = false
    getCohortModules(cohortId, assignmentId)
      .catch(() => null)
      .then((modules) => {
        if (!cancelled) setLoaded({ cohortId, modules })
      })
    return () => {
      cancelled = true
    }
  }, [cohortId, assignmentId])

  const isLoaded = loaded?.cohortId === cohortId
  const modules = isLoaded ? (loaded.modules ?? []) : []

  function getHint(): string {
    if (!cohortId) return 'Choose a cohort first.'
    if (!isLoaded) return 'Loading the modules...'
    if (loaded.modules === null) return 'The modules could not be loaded. Choose the cohort again.'
    return modules.length === 0 ? 'This cohort has no modules yet.' : ''
  }

  return (
    <>
      <Select
        id="support-cohort"
        labelText={optional ? 'Cohort (optional)' : 'Cohort'}
        value={cohortId}
        onChange={(event) => onChange(event.target.value, '')}
      >
        <SelectItem value="" text={optional ? 'Not about one cohort' : 'Choose a cohort'} />
        {cohorts.map((cohort) => <SelectItem key={cohort.id} value={cohort.id} text={cohort.name} />)}
      </Select>
      <Select
        id="support-module"
        labelText={optional ? 'Module (optional)' : 'Module'}
        helperText={getHint()}
        disabled={modules.length === 0}
        // The chosen module is only in the list once the list is loaded.
        value={modules.some((module) => module.moduleId === moduleId) ? moduleId : ''}
        onChange={(event) => onChange(cohortId, event.target.value)}
      >
        <SelectItem value="" text={optional ? 'Not about one module' : 'Choose a module'} />
        {modules.map((module) => <SelectItem key={module.assignmentId} value={module.moduleId} text={module.title} />)}
      </Select>
    </>
  )
}

export default CohortModuleFields
