import { useState } from 'react'
import { Button, Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react'
import { Add } from '@carbon/icons-react'

import CreateMentorMenteeModal from '../components/accounts/CreateMentorMenteeModal'
import PendingInvitations from '../components/accounts/PendingInvitations'
import DirectoryPage from '../components/records/DirectoryPage'
import { MentorList } from '../components/records/RecordLists'
import { StatTiles } from '../components/shared/PageParts'
import { useCountyDirectory } from '../hooks/useCountyDirectory'

function MentorsPage({ title }: { title: string }) {
  const county = useCountyDirectory()
  const [isAdding, setIsAdding] = useState(false)
  const [invitationsKey, setInvitationsKey] = useState(0)
  const [invitationCount, setInvitationCount] = useState(0)

  return (
    <>
      <DirectoryPage
        title={title}
        description="Everyone who mentors in the county, their cohorts and how their mentees are doing."
        county={county}
        action={<Button size="md" renderIcon={Add} onClick={() => setIsAdding(true)}>Add mentor</Button>}
      >
        {({ mentors, progress }, onOpen) => (
          <>
            <StatTiles
              label="Mentor totals"
              stats={[
                { label: 'Mentors', value: mentors.length, detail: 'With a cohort, or invited by you' },
                { label: 'With an active cohort', value: mentors.filter((mentor) => mentor.activeCohorts > 0).length, detail: 'Mentoring now' },
                { label: 'No cohort yet', value: mentors.filter((mentor) => mentor.cohorts.length === 0).length, detail: 'Accepted, not mentoring yet' },
                { label: 'Average progress', value: progress === null ? '–' : `${progress}%`, detail: 'Of all mentees' },
              ]}
            />
            <Tabs>
              <TabList aria-label="Mentor lists">
                <Tab>All mentors</Tab>
                <Tab>{`Pending invitations (${invitationCount})`}</Tab>
              </TabList>
              <TabPanels>
                <TabPanel>
                  <MentorList items={mentors} onOpen={onOpen} empty="No mentors yet. Use Add mentor to invite the first one." />
                </TabPanel>
                <TabPanel>
                  <PendingInvitations roleCode="MENTOR" reloadKey={invitationsKey} onCount={setInvitationCount} />
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}
      </DirectoryPage>

      <CreateMentorMenteeModal
        open={isAdding}
        roleCode="MENTOR"
        onClose={() => {
          setIsAdding(false)
          // Also after a failed email: the account exists by then, so it shows as pending.
          setInvitationsKey((key) => key + 1)
        }}
        onCreated={() => setIsAdding(false)}
      />
    </>
  )
}

export default MentorsPage
