
import { useState } from 'react'
import { UserAvatar } from '@carbon/icons-react'

import { useAuth } from '../../../../app/auth/hooks/useAuth'
import type { RoleNavigation } from '../../config/navigation/navigation.types.ts'

import SidebarBrand from './SidebarBrand'
import SidebarNavigation from './SidebarNavigation'

import './Sidebar.scss'

interface SidebarProps {
  navigation: RoleNavigation
  activePath: string
  onNavigate: (path: string) => void
  mobileOpen: boolean
  onClose: () => void
}

export default function Sidebar({
  navigation,
  activePath,
  onNavigate,
  mobileOpen,
  onClose,
}: SidebarProps) {
  const [collapsedByUser, setCollapsedByUser] = useState<boolean>(false)

  // The phone menu always shows its wording, even if the sidebar was
  // collapsed on a wider screen.
  const collapsed = collapsedByUser && !mobileOpen

  function toggleSidebar() {
    setCollapsedByUser((previous) => !previous)
  }

  const roleLabel = navigation.title

  const { state } = useAuth()
  const userName =
    state.status === 'signedIn'
      ? `${state.user.firstName} ${state.user.lastName}`.trim()
      : ''

  return (
    <aside
      id="emonc-sidebar"
      className={[
        'sidebar',
        collapsed ? 'sidebar--collapsed' : '',
        mobileOpen ? 'sidebar--mobile-open' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={`${roleLabel} navigation`}
      aria-hidden={
        !mobileOpen &&
        typeof window !== 'undefined' &&
        window.innerWidth <= 700
      }
    >
      <SidebarBrand
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggle={toggleSidebar}
        onMobileClose={onClose}
      />

      <SidebarNavigation
        navigation={navigation}
        activePath={activePath}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />

      <div className="sidebar__footer">
        <div className="sidebar__user">
          <div className="sidebar__user-avatar" aria-hidden="true">
            <UserAvatar size={24} />
          </div>

          <div className="sidebar__user-info">
            {/* An account without a name shows its role instead. */}
            <strong>{userName || roleLabel}</strong>
            {userName && <span>{roleLabel}</span>}
            <span>EmONC Workspace</span>
          </div>
        </div>
      </div>
    </aside>
  )
}
