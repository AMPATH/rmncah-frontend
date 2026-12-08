import { useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { InlineNotification, Theme } from '@carbon/react';
import { ArrowLeft, ChevronDown, Dashboard, Education, Hospital, Logout, Settings } from '@carbon/icons-react';
import { rolesPath, usersPath } from '../utils/adminPaths';
import { useAuth } from '../../auth/hooks/useAuth';
import { hasPlatformPermission, isSystemAdmin } from '../../auth/utils/programmeAccess';
import type { AuthUser } from '../../auth/services/authApi';
import { useCanSwitchProgramme } from '../../programme-selection/useDestinations';
import '../admin.scss';

interface Section {
  title: string;
  icon: ComponentType<{ size?: number }>;
  // A link with a permission shows only to someone whose platform roles include it.
  links: { to: string; label: string; permission?: string }[];
}

// The sidebar: the whole platform first, then each programme, then platform-wide pages.
// A programme's pages show when its name is clicked.
const overview = { to: '/platform/overview', label: 'Overview' };
const sections: Section[] = [
  {
    title: 'MPDSR',
    icon: Hospital,
    links: [
      { to: usersPath('MPDSR'), label: 'Users' },
      { to: rolesPath('MPDSR'), label: 'Roles' },
    ],
  },
  {
    title: 'EmONC',
    icon: Education,
    links: [
      { to: usersPath('EMONC'), label: 'Users' },
      { to: rolesPath('EMONC'), label: 'Roles' },
    ],
  },
  {
    title: 'Platform',
    icon: Settings,
    links: [
      { to: usersPath('PLATFORM'), label: 'Administrators' },
      { to: usersPath(), label: 'All users' },
      { to: rolesPath(), label: 'All roles' },
      { to: '/platform/activity', label: 'Activity log', permission: 'platform.audit_logs.read' },
    ],
  },
];

// The menu. A section opens on its own when one of its pages is showing; a click opens or closes it.
function SidebarMenu({ user }: { user: AuthUser | null }) {
  const { pathname } = useLocation();
  const [chosen, setChosen] = useState<Record<string, boolean>>({});

  return (
    <div className="admin-sidebar__menu">
      <NavLink to={overview.to} end className="admin-sidebar__link admin-sidebar__link--top">
        <Dashboard size={16} aria-hidden="true" />
        {overview.label}
      </NavLink>
      {sections.map((section) => {
        const Icon = section.icon;
        const links = section.links.filter((link) => !link.permission || hasPlatformPermission(user, link.permission));
        const showing = links.some((link) => link.to === pathname);
        const open = chosen[section.title] ?? showing;
        const id = `admin-menu-${section.title.toLowerCase()}`;
        return (
          <div key={section.title} className="admin-sidebar__section">
            <button
              type="button"
              className={`admin-sidebar__toggle${showing ? ' admin-sidebar__toggle--current' : ''}`}
              aria-expanded={open}
              aria-controls={id}
              onClick={() => setChosen((current) => ({ ...current, [section.title]: !open }))}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{section.title}</span>
              <ChevronDown size={16} aria-hidden="true" className="admin-sidebar__chevron" />
            </button>
            {open && (
              <div id={id} className="admin-sidebar__sublinks">
                {links.map((link) => (
                  <NavLink key={link.to} to={link.to} end className="admin-sidebar__link admin-sidebar__link--sub">
                    {link.label}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Frame for platform administration. Only a System Administrator gets past it.
function PlatformLayout() {
  const { state, signOut } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const allowed = isSystemAdmin(user);
  const canSwitchProgramme = useCanSwitchProgramme();
  const me = state.status === 'signedIn' ? `${state.user.firstName} ${state.user.lastName}`.trim() : '';

  return (
    <Theme theme="g10" className="platform platform--sidebar">
      <nav className="admin-sidebar" aria-label="Platform administration">
        <div className="admin-sidebar__brand">
          <p className="admin-sidebar__title">Administration</p>
          <span className="admin-sidebar__tagline">AMPATH · RMNCAH PLATFORM</span>
        </div>
        {allowed && <SidebarMenu user={user} />}
        <div className="admin-sidebar__foot">
          {/* Back only for someone with a programme to go back to. */}
          {canSwitchProgramme && (
            <Link to="/" className="admin-sidebar__action">
              <ArrowLeft size={20} aria-hidden="true" /> Programmes
            </Link>
          )}
          <button type="button" className="admin-sidebar__action" onClick={() => void signOut('You are signed out.')}>
            <Logout size={20} aria-hidden="true" /> Sign out
          </button>
          {me && (
            <div className="admin-sidebar__person">
              <p className="admin-sidebar__person-name">{me}</p>
              {allowed && <p className="admin-sidebar__person-role">System Administrator</p>}
            </div>
          )}
        </div>
      </nav>
      <main className="platform__content">
        {!allowed && (
          <InlineNotification
            kind="warning"
            lowContrast
            hideCloseButton
            title="No access"
            subtitle="Only a system administrator can manage users."
          />
        )}
        {allowed && <Outlet />}
      </main>
    </Theme>
  );
}

export default PlatformLayout;
