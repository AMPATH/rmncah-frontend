import { useState } from 'react'
import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react'

import { useCohortSubmissions } from '../../../hooks/useCohortSubmissions.ts'
import SubmittedCohorts from '../components/cohorts/SubmittedCohorts'
import DirectoryPage from '../components/records/DirectoryPage'
import { CohortList } from '../components/records/RecordLists'
import { StatTiles } from '../components/shared/PageParts'
import { useCountyDirectory } from '../hooks/useCountyDirectory'

// The County Mentor can see every cohort in the county. Only the cohort's mentor can change it.
function CohortsPage({ title }: { title: string }) {
  const county = useCountyDirectory()
  const submissions = useCohortSubmissions('county', county.assignmentId)
  const [tab, setTab] = useState(0)

  function reload() {
    county.reload()
    submissions.reload()
  }

  return (
    <DirectoryPage
      title={title}
      description="Every cohort in the county, who mentors it and how it is going."
      county={{ ...county, reload }}
    >
      {({ cohorts, progress }, onOpen) => {
        const withStatus = (status: string) => cohorts.filter((cohort) => cohort.status === status).length
        const list = <CohortList items={cohorts} onOpen={onOpen} empty="No cohorts yet. They show here when a mentor creates one." />
        const waiting = submissions.items?.filter((item) => item.status === 'SUBMITTED').length
        return (
          <>
            <StatTiles
              label="Cohort totals"
              stats={[
                { label: 'Cohorts', value: cohorts.length, detail: `${withStatus('DRAFT')} not started` },
                { label: 'Active', value: withStatus('ACTIVE'), detail: 'Running now' },
                { label: 'Completed', value: withStatus('COMPLETED'), detail: 'Finished' },
                { label: 'Average progress', value: progress === null ? '–' : `${progress}%`, detail: 'Across county cohorts' },
              ]}
            />
            {/* There is only the list until the backend has cohort submissions. */}
            {submissions.items && county.assignmentId ? (
              <Tabs selectedIndex={tab} onChange={({ selectedIndex }) => setTab(selectedIndex)}>
                <TabList aria-label="Cohort lists">
                  <Tab>All cohorts</Tab>
                  <Tab>{`Submitted cohorts (${waiting})`}</Tab>
                </TabList>
                <TabPanels>
                  <TabPanel>{list}</TabPanel>
                  <TabPanel>
                    <SubmittedCohorts
                      submissions={submissions.items}
                      error={submissions.error}
                      assignmentId={county.assignmentId}
                      onOpenCohort={(id) => onOpen({ kind: 'cohort', id })}
                      onChanged={submissions.reload}
                    />
                  </TabPanel>
                </TabPanels>
              </Tabs>
            ) : (
              list
            )}
          </>
        )
      }}
    </DirectoryPage>
  )
}

export default CohortsPage
