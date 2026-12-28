import { useState } from 'react'
import { Button, Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react'
import { Add } from '@carbon/icons-react'

import TransferRequests from '../../../components/workflow/TransferRequests'
import CreateMentorMenteeModal from '../components/accounts/CreateMentorMenteeModal'
import PendingInvitations from '../components/accounts/PendingInvitations'
import DirectoryPage from '../components/records/DirectoryPage'
import { MenteeList } from '../components/records/RecordLists'
import { StatTiles } from '../components/shared/PageParts'
import { useCountyDirectory } from '../hooks/useCountyDirectory'

const TRANSFERS_TAB = 1

function MenteesPage({ title }: { title: string }) {
  const county = useCountyDirectory()
  const [isAdding, setIsAdding] = useState(false)
  const [invitationsKey, setInvitationsKey] = useState(0)
  const [invitationCount, setInvitationCount] = useState(0)
  const [transferCount, setTransferCount] = useState(0)
  // The overview links here with ?tab=transfers.
  const [tab, setTab] = useState(() =>
    new URLSearchParams(window.location.search).get('tab') === 'transfers' ? TRANSFERS_TAB : 0,
  )

  return (
    <>
      <DirectoryPage
        title={title}
        description="Everyone who is learning in the county, where they are and how far they have come."
        county={county}
        action={<Button size="md" renderIcon={Add} onClick={() => setIsAdding(true)}>Add mentee</Button>}
      >
        {({ mentees, progress }, onOpen) => {
          const withStatus = (status: string) => mentees.filter((mentee) => mentee.record?.membership.status === status).length
          return (
            <>
              <StatTiles
                label="Mentee totals"
                stats={[
                  { label: 'Mentees', value: mentees.length, detail: `${mentees.filter((mentee) => !mentee.record).length} with no cohort yet` },
                  { label: 'Active', value: withStatus('ACTIVE'), detail: 'Learning in a cohort now' },
                  { label: 'Completed', value: withStatus('COMPLETED'), detail: 'Finished their cohort' },
                  { label: 'Average progress', value: progress === null ? '–' : `${progress}%`, detail: 'Across county cohorts' },
                ]}
              />
              <Tabs selectedIndex={tab} onChange={({ selectedIndex }) => setTab(selectedIndex)}>
                <TabList aria-label="Mentee lists">
                  <Tab>All mentees</Tab>
                  <Tab>{`Transfer requests (${transferCount})`}</Tab>
                  <Tab>{`Pending invitations (${invitationCount})`}</Tab>
                </TabList>
                <TabPanels>
                  <TabPanel>
                    <MenteeList items={mentees} onOpen={onOpen} empty="No mentees yet. Use Add mentee to invite the first one." />
                  </TabPanel>
                  <TabPanel>
                    <TransferRequests assignmentId={county.assignmentId} onCount={setTransferCount} onReviewed={county.reload} />
                  </TabPanel>
                  <TabPanel>
                    <PendingInvitations roleCode="MENTEE" reloadKey={invitationsKey} onCount={setInvitationCount} />
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </>
          )
        }}
      </DirectoryPage>

      <CreateMentorMenteeModal
        open={isAdding}
        roleCode="MENTEE"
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

export default MenteesPage
