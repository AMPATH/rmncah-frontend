// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import Sidebar from './Sidebar'

const navigation = {
  title: 'Mentor',
  groups: [{ label: 'Cohorts', items: [{ label: 'My Cohorts', path: '/mentor/cohorts', icon: null }] }],
}

const sidebar = (mobileOpen: boolean) => (
  <Sidebar navigation={navigation} activePath="" onNavigate={() => {}} mobileOpen={mobileOpen} onClose={() => {}} />
)

afterEach(cleanup)

describe('Sidebar', () => {
  it('shows the wording in the phone menu even when it was collapsed before', () => {
    const { rerender } = render(sidebar(false))
    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(screen.queryByText('My Cohorts')).toBeNull()

    rerender(sidebar(true))
    expect(screen.getByText('My Cohorts')).toBeTruthy()
    expect(screen.getByText('Cohorts')).toBeTruthy()
    expect(screen.getByText('EmONC')).toBeTruthy()
  })
})
