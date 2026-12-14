import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  Button,
  Header,
  HeaderContainer,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderMenuButton,
  HeaderName,
  HeaderPanel,
  Modal,
  SideNav,
  SideNavItems,
  SideNavLink,
  Select,
  SelectItem,
  Theme,
} from '@carbon/react';
import type { CarbonIconType } from '@carbon/icons-react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Devices,
  DocumentAdd,
  Edit,
  Home,
  ListChecked,
  Logout,
  Notification,
  Password,
  Report,
  Time,
  UserAvatar,
  UserProfile,
} from '@carbon/icons-react';
import { useCurrentUser } from '../../../context/currentUserContext';
import { useAuth } from '../../../../../app/auth/hooks/useAuth';
import { useCanSwitchProgramme } from '../../../../../app/programme-selection/useDestinations';
import { canAny } from '../../../auth/permissions';
import { permissionsForPath } from '../../../auth/pageAccess';
import { useApiData } from '../../../hooks/useApiData';
import { LARGE_SCREEN_QUERY, useMediaQuery } from '../../../hooks/useMediaQuery';
import { NOTIFICATIONS_CHANGED_EVENT, getUnreadCount } from '../../../features/notifications/services/notificationService';
import { showToast } from '../../shared/toast/toast';
import { initialsOf } from '../../../features/profile/utils/profileFigures';
import { WITHOUT_PLACE_ID } from '../../../auth/backendIdentity';
import AmpathLogo from '../../../../../app/components/AmpathLogo';
import './MPDSRTopbar.scss';

interface NavItem {
  path: string;
  label: string;
  icon: CarbonIconType;
}

const navItems: NavItem[] = [
  { path: '/mpdsr', label: 'Overview', icon: Home },
  { path: '/issues/new', label: 'Log issue', icon: DocumentAdd },
  { path: '/issues', label: 'Issues', icon: Edit },
  { path: '/recommendations', label: 'Recommendations', icon: ListChecked },
  { path: '/actions/overdue', label: 'Overdue and reassign', icon: Time },
  { path: '/reports', label: 'Reports', icon: Report },
];

interface MenuProps {
  // Whether the side menu is open on a wide screen (computer, or a phone showing the computer layout).
  wideMenuOpen: boolean;
  onToggleWideMenu: () => void;
}

interface HeaderContentProps extends MenuProps {
  isSideNavExpanded: boolean;
  onClickSideNavExpand: () => void;
}

function HeaderContent({ isSideNavExpanded, onClickSideNavExpand, wideMenuOpen, onToggleWideMenu }: HeaderContentProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [managingAccount, setManagingAccount] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  
  const isLargeScreen = useMediaQuery(LARGE_SCREEN_QUERY);
  // The menu button opens and closes the side menu on every screen size.
  const menuOpen = isLargeScreen ? wideMenuOpen : isSideNavExpanded;
  const toggleMenu = isLargeScreen ? onToggleWideMenu : onClickSideNavExpand;
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, placeChoice } = useCurrentUser();
  const { state: authState, signOut } = useAuth();
  const canSwitchProgramme = useCanSwitchProgramme();
  // The name on the account that signed in, from the backend.
  const accountName = authState.status === 'signedIn' ? `${authState.user.firstName} ${authState.user.lastName}` : '';
  const accountEmail = authState.status === 'signedIn' ? authState.user.email : '';

  // Working without a place (a PCN Coordinator), there is no place to give an overview or a list of
  // recommendations for: those pages send them to Overdue and reassign, so the menu leaves them out.
  const withoutPlace = placeChoice.chosen?.organizationAssignmentId === WITHOUT_PLACE_ID;
  const placeOnly = ['/mpdsr', '/recommendations'];
  const visibleItems = navItems.filter(
    (item) => canAny(currentUser, permissionsForPath(item.path)) && !(withoutPlace && placeOnly.includes(item.path)),
  );
  // Closed on a computer, the menu stays as a strip of icons.
  const rail = isLargeScreen && !wideMenuOpen;
  // Shown under their name at the foot of the side menu.
  const accountRole = currentUser
    ? [currentUser.roleName, currentUser.assignedLocations.join(', ')].filter(Boolean).join(' · ')
    : 'No MPDSR role yet';

  
  // The bell's number: checked on each page, when notifications are read, and every minute.
  const { data: unreadCount, reload: reloadNotifications } = useApiData<number>(
    () => getUnreadCount(currentUser?.id ?? ''),
    0,
    [currentUser?.id, location.pathname]
  );

  // Set up once; always calls the latest reload.
  const reloadRef = useRef(reloadNotifications);
  useEffect(() => {
    reloadRef.current = reloadNotifications;
  });
  useEffect(() => {
    const check = () => reloadRef.current();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, check);
    const timer = window.setInterval(check, 60_000);
    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, check);
      window.clearInterval(timer);
    };
  }, []);

  
  function handleLogout() {
    setProfileOpen(false);
    setConfirmingLogout(true);
  }

  // Ends the session on the server; the app then shows the sign-in page.
  function confirmLogout() {
    setConfirmingLogout(false);
    void signOut('You are signed out.');
  }

  // Someone with MPDSR roles at several places picks where they work now.
  function handleSwitchPlace(id: string) {
    setProfileOpen(false);
    placeChoice.choose(id);
    navigate('/mpdsr');
    const place = placeChoice.places.find((item) => item.organizationAssignmentId === id);
    if (place) showToast(`Now working at ${place.placeName} as ${place.roleName}.`);
  }

  return (
    <>
    <Header aria-label="MPDSR" className="topbar">
      {}
      <HeaderMenuButton
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        isActive={menuOpen}
        isCollapsible
        onClick={toggleMenu}
      />

      <HeaderName as={Link} to="/mpdsr" prefix="" className="topbar__brand">
        <AmpathLogo />
        <span className="topbar__divider" aria-hidden="true" />
        <span>MPDSR</span>
      </HeaderName>

      <HeaderGlobalBar>
        <HeaderGlobalAction
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          isActive={location.pathname === '/notifications'}
          onClick={() => navigate('/notifications')}
        >
          <span className="bell">
            <Notification size={20} />
            {unreadCount > 0 && (
              <span className="bell__badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
            )}
          </span>
        </HeaderGlobalAction>
        <HeaderGlobalAction
          aria-label={profileOpen ? 'Close profile' : 'Profile'}
          isActive={profileOpen}
          onClick={() => setProfileOpen(!profileOpen)}
          tooltipAlignment="end"
        >
          <UserAvatar size={20} />
        </HeaderGlobalAction>
      </HeaderGlobalBar>

      <HeaderPanel expanded={profileOpen} className="profile-panel">
        {/* A light panel, like the rest of MPDSR, inside the dark header. */}
        <Theme theme="white" className="profile-panel__body">
        <div inert={profileOpen === false}>
        <div className="profile-panel__user">
          <span className="profile-panel__avatar" aria-hidden="true">
            {accountName ? initialsOf(accountName) : <UserAvatar size={20} />}
          </span>
          <div>
            <p className="profile-panel__name">{accountName}</p>
            <p className="profile-panel__role">{accountEmail}</p>
            {currentUser ? (
              <>
                <p className="profile-panel__role">{currentUser.roleName}</p>
                <p className="profile-panel__role">{currentUser.assignedLocations.join(', ')}</p>
              </>
            ) : (
              <p className="profile-panel__role">No MPDSR role yet</p>
            )}
          </div>
        </div>

        {/* The account pages sit under one "Manage account" line, opened with a click. */}
        <Button
          className="profile-panel__button"
          kind="ghost"
          renderIcon={managingAccount ? ChevronUp : ChevronDown}
          aria-expanded={managingAccount}
          aria-controls="profile-panel-account"
          onClick={() => setManagingAccount(!managingAccount)}
        >
          Manage account
        </Button>
        {managingAccount && (
          <div id="profile-panel-account" className="profile-panel__sub">
            {currentUser && (
              <Button
                className="profile-panel__button profile-panel__button--sub"
                kind="ghost"
                renderIcon={UserProfile}
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/profile');
                }}
              >
                View my profile
              </Button>
            )}
            <Button
              className="profile-panel__button profile-panel__button--sub"
              kind="ghost"
              renderIcon={Password}
              onClick={() => {
                setProfileOpen(false);
                navigate('/change-password', { state: { from: location.pathname } });
              }}
            >
              Change password
            </Button>
            <Button
              className="profile-panel__button profile-panel__button--sub"
              kind="ghost"
              renderIcon={Devices}
              onClick={() => {
                setProfileOpen(false);
                navigate('/sessions', { state: { from: location.pathname } });
              }}
            >
              Signed-in devices
            </Button>
          </div>
        )}

        {placeChoice.places.length > 1 && (
          <div className="profile-panel__acting-as">
            <Select
              id="workingPlace"
              labelText="Working at"
              size="sm"
              value={placeChoice.chosen?.organizationAssignmentId ?? ''}
              onChange={(event) => handleSwitchPlace(event.target.value)}
            >
              {placeChoice.places.map((place) => (
                <SelectItem
                  key={place.organizationAssignmentId}
                  value={place.organizationAssignmentId}
                  text={`${place.placeName} (${place.roleName})`}
                />
              ))}
            </Select>
          </div>
        )}

        {/* Someone with another programme goes back to the welcome page to switch. */}
        {canSwitchProgramme && (
          <Button
            className="profile-panel__button"
            kind="ghost"
            renderIcon={ArrowLeft}
            onClick={() => {
              setProfileOpen(false);
              navigate('/');
            }}
          >
            Back to programmes
          </Button>
        )}

        <hr className="profile-panel__divider" />
        <Button
          className="profile-panel__button"
          kind="danger--ghost"
          renderIcon={Logout}
          onClick={handleLogout}
        >
          Log out
        </Button>
        </div>
        </Theme>
      </HeaderPanel>

      {}
      <Theme theme="white">
        <SideNav
          aria-label="MPDSR navigation"
          expanded={isLargeScreen ? true : menuOpen}
          isPersistent={false}
          onSideNavBlur={isLargeScreen ? undefined : onClickSideNavExpand}
          className={rail ? 'side-nav side-nav--rail' : 'side-nav'}
        >
          <div className="side-nav__intro">
            <p className="side-nav__label">Maternal and perinatal</p>
            <p className="side-nav__blurb">Deaths and near misses, reviews and the actions that follow.</p>
          </div>

          <SideNavItems>
            {visibleItems.map((item) => (
              <SideNavLink
                key={item.path}
                as={Link}
                to={item.path}
                renderIcon={item.icon}
                isActive={location.pathname === item.path}
                title={item.label}
              >
                {item.label}
              </SideNavLink>
            ))}
          </SideNavItems>

          <div className="side-nav__footer">
            {canSwitchProgramme && (
              <button type="button" className="side-nav__action" onClick={() => navigate('/')} title="Back to programmes">
                <ArrowLeft size={20} aria-hidden="true" />
                <span>Back to programmes</span>
              </button>
            )}
            <div className="side-nav__person">
              <p className="side-nav__person-name">{accountName}</p>
              <p className="side-nav__person-role">{accountRole}</p>
            </div>
          </div>
        </SideNav>
      </Theme>
    </Header>

    <Theme theme="white">
      <Modal
        open={confirmingLogout}
        danger
        size="xs"
        modalHeading="Log out?"
        primaryButtonText="Log out"
        secondaryButtonText="Stay signed in"
        onRequestClose={() => setConfirmingLogout(false)}
        onRequestSubmit={confirmLogout}
      >
        <p>
          {accountName ? `You are signed in as ${accountName}. ` : ''}
          You will need to sign in again to continue.
        </p>
      </Modal>
    </Theme>
    </>
  );
}

function MPDSRTopbar({ wideMenuOpen, onToggleWideMenu }: MenuProps) {
  return (
    <Theme theme="g100">
      <HeaderContainer
        render={(shell) => <HeaderContent {...shell} wideMenuOpen={wideMenuOpen} onToggleWideMenu={onToggleWideMenu} />}
      />
    </Theme>
  );
}

export default MPDSRTopbar;
