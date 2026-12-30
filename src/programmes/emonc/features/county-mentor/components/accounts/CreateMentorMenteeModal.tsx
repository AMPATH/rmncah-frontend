import { useEffect, useState } from 'react'
import {
  ComboBox,
  InlineNotification,
  Modal,
  Stack,
  TextInput,
} from '@carbon/react'

import { useAuth } from '../../../../../../app/auth/hooks/useAuth'
import { EMAIL_PATTERN } from '../../../../../../app/auth/utils/passwordRules'
import { messageOf } from '../../../../../../app/admin/hooks/useAsync'
import {
  listEmoncFacilities,
  listSubCounties,
  type Place,
} from '../../../../../../app/admin/services/platformApi'

import {
  createMentorMentee,
  findCountyAssignmentId,
  findCountyId,
} from '../../services/mentor-account.api.ts'

interface Props {
  open: boolean
  roleCode: 'MENTOR' | 'MENTEE'
  onClose: () => void
  onCreated: () => void
}

function getLocalDateKey(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function CreateMentorMenteeModal({
  open,
  roleCode,
  onClose,
  onCreated,
}: Props) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  const countyId = findCountyId(user)
  const countyAssignmentId = findCountyAssignmentId(user)
  const label = roleCode === 'MENTOR' ? 'mentor' : 'mentee'
  const today = getLocalDateKey()

  // Form fields
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [roleExpiresAt, setRoleExpiresAt] = useState('')
  const [subCountyId, setSubCountyId] = useState('')
  const [facilityId, setFacilityId] = useState('')

  // Dropdown lists
  const [subCounties, setSubCounties] = useState<Place[]>([])
  const [facilities, setFacilities] = useState<Place[]>([])

  // Form status
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // The email address, when the account was saved but the invitation was not sent.
  const [notSentTo, setNotSentTo] = useState('')

  // When the modal opens, load the sub-counties of the user's own county.
  useEffect(() => {
    if (!open || !countyId) return

    let cancelled = false

    listSubCounties(countyId)
      .then((items) => {
        if (!cancelled) setSubCounties(items)
      })
      .catch(() => {
        if (!cancelled) setSubCounties([])
      })

    return () => {
      cancelled = true
    }
  }, [open, countyId])

  // When a sub-county is picked, load its facilities.
  // This uses the EmONC route and sends the county assignment, so a County Mentor
  // does not need the platform facilities permission.
  useEffect(() => {
    if (!subCountyId || !countyAssignmentId) return

    let cancelled = false

    listEmoncFacilities(subCountyId, countyAssignmentId)
      .then((items) => {
        if (!cancelled) setFacilities(items)
      })
      .catch(() => {
        if (!cancelled) setFacilities([])
      })

    return () => {
      cancelled = true
    }
  }, [subCountyId, countyAssignmentId])

  const problems = {
    firstName: firstName.trim() ? '' : 'Enter a first name.',
    lastName: lastName.trim() ? '' : 'Enter a last name.',
    email: EMAIL_PATTERN.test(email.trim())
      ? ''
      : 'Enter a valid email address.',
    facility: facilityId ? '' : 'Choose a facility.',
    expiry:
      !roleExpiresAt || roleExpiresAt >= today
        ? ''
        : 'Role expiry date cannot be in the past.',
  }

  function reset() {
    setFirstName('')
    setLastName('')
    setEmail('')
    setPhoneNumber('')
    setRoleExpiresAt('')
    setSubCountyId('')
    setFacilityId('')
    setFacilities([])
    setTried(false)
    setError('')
    setNotSentTo('')
  }

  function handleClose() {
    reset()
    onClose()
  }

  async function submit() {
    setTried(true)

    if (Object.values(problems).some(Boolean)) return

    if (!countyAssignmentId) {
      setError('Your account has no active county assignment.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const created = await createMentorMentee(
        {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          facilityId,
          roleCode,
          ...(phoneNumber.trim() ? { phoneNumber: phoneNumber.trim() } : {}),
          ...(roleExpiresAt ? { roleExpiresAt } : {}),
        },
        countyAssignmentId,
      )

      if (created.invitationSent === false) {
        setNotSentTo(email.trim())
        return
      }

      reset()
      onCreated()
      onClose()
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setSaving(false)
    }
  }

  if (notSentTo) {
    return (
      <Modal open={open} passiveModal modalHeading="Invitation not sent" onRequestClose={handleClose}>
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title={`The ${label}'s account was created, but the email to ${notSentTo} was not sent.`}
          subtitle={'Do not add them again. Open "Pending invitations" and select "Resend invitation".'}
        />
      </Modal>
    )
  }

  return (
    <Modal
      open={open}
      modalHeading={`Add ${label}`}
      primaryButtonText={
        saving ? 'Sending invitation...' : 'Add and send invitation'
      }
      secondaryButtonText="Cancel"
      primaryButtonDisabled={saving}
      onRequestClose={handleClose}
      onRequestSubmit={submit}
    >
      <p>
        They get an email with a link to set their password. The link works
        for 24 hours.
      </p>

      {error && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title={`Couldn't add the ${label}`}
          subtitle={error}
        />
      )}

      <Stack gap={5}>
        <TextInput
          id={`${label}-first-name`}
          labelText="First name"
          value={firstName}
          invalid={tried && Boolean(problems.firstName)}
          invalidText={problems.firstName}
          onChange={(e) => setFirstName(e.target.value)}
        />

        <TextInput
          id={`${label}-last-name`}
          labelText="Last name"
          value={lastName}
          invalid={tried && Boolean(problems.lastName)}
          invalidText={problems.lastName}
          onChange={(e) => setLastName(e.target.value)}
        />

        <TextInput
          id={`${label}-email`}
          type="email"
          labelText="Email"
          value={email}
          invalid={tried && Boolean(problems.email)}
          invalidText={problems.email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <TextInput
          id={`${label}-phone`}
          labelText="Phone number (optional)"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
        />

        <ComboBox<Place>
          id={`${label}-sub-county`}
          titleText="Sub-county"
          placeholder="Type or choose a sub-county"
          items={subCounties}
          itemToString={(item) => item?.name ?? ''}
          selectedItem={
            subCounties.find((item) => item.id === subCountyId) ?? null
          }
          disabled={subCounties.length === 0}
          shouldFilterItem={({ item, inputValue }) =>
            item.name.toLowerCase().includes((inputValue ?? '').toLowerCase())
          }
          onChange={({ selectedItem }) => {
            setSubCountyId(selectedItem?.id ?? '')
            setFacilityId('')
            setFacilities([])
          }}
        />

        <ComboBox<Place>
          id={`${label}-facility`}
          titleText="Facility"
          placeholder="Type or choose a facility"
          items={facilities}
          itemToString={(item) => item?.name ?? ''}
          selectedItem={
            facilities.find((item) => item.id === facilityId) ?? null
          }
          disabled={facilities.length === 0}
          invalid={tried && Boolean(problems.facility)}
          invalidText={problems.facility}
          shouldFilterItem={({ item, inputValue }) =>
            item.name.toLowerCase().includes((inputValue ?? '').toLowerCase())
          }
          onChange={({ selectedItem }) =>
            setFacilityId(selectedItem?.id ?? '')
          }
        />

        <TextInput
          id={`${label}-expiry`}
          type="date"
          labelText="Role expiry date (optional)"
          value={roleExpiresAt}
          min={today}
          invalid={tried && Boolean(problems.expiry)}
          invalidText={problems.expiry}
          onChange={(e) => setRoleExpiresAt(e.target.value)}
        />
      </Stack>
    </Modal>
  )
}

export default CreateMentorMenteeModal
