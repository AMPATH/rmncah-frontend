import { InlineNotification } from '@carbon/react'

import DirectoryPage from '../components/records/DirectoryPage'
import { FacilityList } from '../components/records/RecordLists'
import { StatTiles } from '../components/shared/PageParts'
import { useCountyDirectory } from '../hooks/useCountyDirectory'

// Every active facility in the county, so it is clear where mentorship has not reached yet.
function FacilitiesPage({ title }: { title: string }) {
  const county = useCountyDirectory()

  return (
    <DirectoryPage title={title} description="Where mentorship is happening in the county, and where it has not started." county={county}>
      {({ facilities, hasAllFacilities }, onOpen) => {
        const withActive = facilities.filter((facility) => facility.activeCohorts > 0).length
        return (
          <>
            {!hasAllFacilities && (
              <InlineNotification
                kind="warning"
                lowContrast
                hideCloseButton
                title="Some facilities are missing"
                subtitle="Only facilities with a cohort could be loaded. Use Refresh to try again."
              />
            )}
            <StatTiles
              label="Facility totals"
              stats={[
                { label: 'Facilities', value: facilities.length, detail: 'Active in the county' },
                { label: 'With an active cohort', value: withActive, detail: 'Mentorship is running' },
                { label: 'No cohort yet', value: facilities.filter((facility) => facility.cohorts.length === 0).length, detail: 'Mentorship has not started' },
                {
                  label: 'Coverage',
                  value: facilities.length === 0 ? '–' : `${Math.round((withActive / facilities.length) * 100)}%`,
                  detail: 'Facilities with an active cohort',
                },
              ]}
            />
            <FacilityList items={facilities} onOpen={onOpen} empty="No facilities are registered in this county yet." />
          </>
        )
      }}
    </DirectoryPage>
  )
}

export default FacilitiesPage
