import { useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { InlineNotification, Theme } from '@carbon/react';
import { ArrowLeft, Building, ChevronDown, Dashboard, Devices, Education, Hospital, Menu, Password, Settings } from '@carbon/icons-react';
import { savedAdminMenuOpen, saveAdminMenuOpen } from '../utils/adminMenuMemory';
import { rolesPath, usersPath } from '../utils/adminPaths';
import { useAuth } from '../../auth/hooks/useAuth';
import { hasPlatformPermission, isSystemAdmin } from '../../auth/utils/programmeAccess';
import type { AuthUser } from '../../auth/services/authApi';
import { useCanSwitchProgramme } from '../../programme-selection/useDestinations';
import AmpathLogo from '../../components/AmpathLogo';
import AccountMenu from '../../components/AccountMenu';
import '../admin.scss';

interface Section {
  title: string;
  icon: ComponentType<{ size?: number }>;
  // A link with a permission shows only to someone whose platform roles include it.
  // A link with "within" stays marked on the pages under it (a facility's own page, say).
  links: { to: string; label: string; permission?: string; within?: string }[];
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
    title: 'Facilities',
    icon: Building,
    links: [
      { to: '/platform/facilities', label: 'Facilities', permission: 'platform.facilities.read', within: '/platform/facilities/' },
      { to: '/platform/community-units', label: 'Community Units', permission: 'platform.community_units.read', within: '/platform/community-units/' },
      { to: '/platform/facilities/import', label: 'Bulk import', permission: 'platform.facilities.import' },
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
// Closed to icons, a programme's icon opens the menu with its pages showing.
function SidebarMenu({ user, onOpenMenu }: { user: AuthUser | null; onOpenMenu?: () => void }) {
  const { pathname } = useLocation();
  const [chosen, setChosen] = useState<Record<string, boolean>>({});

  return (
    <div className="admin-sidebar__menu">
      <NavLink to={overview.to} end className="admin-sidebar__link admin-sidebar__link--top" title={overview.label}>
        <Dashboard size={20} aria-hidden="true" />
        <span className="admin-sidebar__label">{overview.label}</span>
      </NavLink>
      {sections.map((section) => {
        const Icon = section.icon;
        const links = section.links.filter((link) => !link.permission || hasPlatformPermission(user, link.permission));
        if (links.length === 0) return null;
        const showing = links.some((link) => link.to === pathname || (link.within !== undefined && pathname.startsWith(link.within)));
        const open = chosen[section.title] ?? showing;
        const id = `admin-menu-${section.title.toLowerCase()}`;
        return (
          <div key={section.title} className="admin-sidebar__section">
            <button
              type="button"
              className={`admin-sidebar__toggle${showing ? ' admin-sidebar__toggle--current' : ''}`}
              aria-expanded={open}
              aria-controls={id}
              onClick={() => {
                if (onOpenMenu) {
                  onOpenMenu();
                  setChosen((current) => ({ ...current, [section.title]: true }));
                  return;
                }
                setChosen((current) => ({ ...current, [section.title]: !open }));
              }}
              title={section.title}
            >
              <Icon size={20} aria-hidden="true" />
              <span className="admin-sidebar__label">{section.title}</span>
              <ChevronDown size={16} aria-hidden="true" className="admin-sidebar__chevron" />
            </button>
            {open && (
              <div id={id} className="admin-sidebar__sublinks">
                {links.map((link) => (
                  <NavLink key={link.to} to={link.to} end={!link.within} className="admin-sidebar__link admin-sidebar__link--sub">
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
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const user = state.status === 'signedIn' ? state.user : null;
  const allowed = isSystemAdmin(user);
  const canSwitchProgramme = useCanSwitchProgramme();
  const me = state.status === 'signedIn' ? `${state.user.firstName} ${state.user.lastName}`.trim() : '';
  // Open, or closed to a strip of icons; remembered in this browser.
  const [menuOpen, setMenuOpen] = useState(savedAdminMenuOpen);
  const toggleMenu = () => {
    setMenuOpen(!menuOpen);
    saveAdminMenuOpen(!menuOpen);
  };

  return (
    <Theme theme="g10" className="platform platform--sidebar">
      {/* The blue bar across the top, like MPDSR's: the menu button, the logo and the name, and the account menu. */}
      <header className="admin-topbar">
        <button
          type="button"
          className="admin-topbar__burger"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={toggleMenu}
        >
          <Menu size={20} aria-hidden="true" />
        </button>
        <Link to="/platform/overview" className="admin-topbar__brand">
          <AmpathLogo />
          <span className="admin-topbar__divider" aria-hidden="true" />
          <span>Administration</span>
        </Link>
        {me && (
          <div className="admin-topbar__account">
            <AccountMenu
              name={me}
              email={user?.email}
              role={allowed ? 'System Administrator' : undefined}
              accountLinks={[
                {
                  label: 'Change password',
                  icon: Password,
                  onSelect: () => navigate('/change-password', { state: { from: pathname } }),
                },
                {
                  label: 'Signed-in devices',
                  icon: Devices,
                  onSelect: () => navigate('/sessions', { state: { from: pathname } }),
                },
              ]}
              onLogOut={() => void signOut('You are signed out.')}
            />
          </div>
        )}
      </header>
      <div className="admin-body">
        <div className={menuOpen ? 'admin-sidebar-slot' : 'admin-sidebar-slot admin-sidebar-slot--rail'}>
          <nav className="admin-sidebar" aria-label="Platform administration">
            {allowed && <SidebarMenu user={user} onOpenMenu={menuOpen ? undefined : toggleMenu} />}
            <div className="admin-sidebar__foot">
              {/* Back only for someone with a programme to go back to. */}
              {canSwitchProgramme && (
                <Link to="/" className="admin-sidebar__action" title="Programmes">
                  <ArrowLeft size={20} aria-hidden="true" />
                  <span className="admin-sidebar__label">Programmes</span>
                </Link>
              )}
              {me && (
                <div className="admin-sidebar__person">
                  <p className="admin-sidebar__person-name">{me}</p>
                  {allowed && <p className="admin-sidebar__person-role">System Administrator</p>}
                </div>
              )}
            </div>
          </nav>
        </div>
        <main className="platform__content">
          {!allowed && (
            <>
              <InlineNotification
                kind="warning"
                lowContrast
                hideCloseButton
                title="No access"
                subtitle="Only a system administrator can manage users."
              />
              <p>
                <Link to="/">Go to your programmes</Link>
              </p>
            </>
          )}
          {allowed && <Outlet />}
        </main>
      </div>
    </Theme>
  );
}

export default PlatformLayout;
