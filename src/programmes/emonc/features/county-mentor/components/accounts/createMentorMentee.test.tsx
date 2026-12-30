// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

vi.mock('../../../../../../app/auth/hooks/useAuth', () => ({ useAuth: () => ({ state: { status: 'signedIn', user: { id: 'county-1' } } }) }))
vi.mock('../../../../../../app/admin/services/platformApi', () => ({
  listSubCounties: vi.fn().mockResolvedValue([{ id: 's1', name: 'Test Sub-county' }]),
  listEmoncFacilities: vi.fn().mockResolvedValue([{ id: 'f1', name: 'Test Hospital' }]),
}))
vi.mock('../../services/mentor-account.api.ts', () => ({
  createMentorMentee: vi.fn(),
  findCountyId: () => 'c1',
  findCountyAssignmentId: () => 'a1',
}))

import { createMentorMentee } from '../../services/mentor-account.api.ts'
import CreateMentorMenteeModal from './CreateMentorMenteeModal'

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
Element.prototype.scrollIntoView = () => {}

afterEach(cleanup)

// The lists load first, so wait until the dropdown can be used.
async function choose(name: RegExp, option: string) {
  const box = screen.getByRole<HTMLInputElement>('combobox', { name })
  await vi.waitFor(() => expect(box.disabled).toBe(false))
  fireEvent.click(box)
  fireEvent.click(await screen.findByText(option))
}

async function addMentor(invitationSent: boolean) {
  vi.mocked(createMentorMentee).mockResolvedValue({ id: 'u1', invitationSent })
  const onCreated = vi.fn()
  const onClose = vi.fn()
  render(<CreateMentorMenteeModal open roleCode="MENTOR" onClose={onClose} onCreated={onCreated} />)
  fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ana' } })
  fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Test' } })
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'ana@example.org' } })
  await choose(/sub-county/i, 'Test Sub-county')
  await choose(/facility/i, 'Test Hospital')
  fireEvent.click(screen.getByRole('button', { name: 'Add and send invitation' }))
  return { onCreated, onClose }
}

it('closes after the invitation was sent', async () => {
  const { onCreated } = await addMentor(true)
  await vi.waitFor(() => expect(onCreated).toHaveBeenCalled())
})

it('explains what to do when the account was created but the email failed', async () => {
  const { onCreated, onClose } = await addMentor(false)
  expect(await screen.findByText(/the email to ana@example.org was not sent/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add and send invitation' })).toBeNull()
  expect(onCreated).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: /close/i }))
  expect(onClose).toHaveBeenCalled()
})
