import DirectoryPage from '../components/records/DirectoryPage'
import { CohortList } from '../components/records/RecordLists'
import { StatTiles } from '../components/shared/PageParts'
import { useCountyDirectory } from '../hooks/useCountyDirectory'

// The County Mentor can see every cohort in the county. Only the cohort's mentor can change it.
function CohortsPage({ title }: { title: string }) {
  const county = useCountyDirectory()

  return (
    <DirectoryPage title={title} description="Every cohort in the county, who mentors it and how it is going." county={county}>
      {({ cohorts, progress }, onOpen) => {
        const withStatus = (status: string) => cohorts.filter((cohort) => cohort.status === status).length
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
            <CohortList items={cohorts} onOpen={onOpen} empty="No cohorts yet. They show here when a mentor creates one." />
          </>
        )
      }}
    </DirectoryPage>
  )
}

export default CohortsPage
