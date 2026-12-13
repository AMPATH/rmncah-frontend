import { Content, Theme } from '@carbon/react';
import { Fragment, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import MPDSRTopbar from './topbar/MPDSRTopbar';
import ToastHost from '../shared/toast/ToastHost';
import BackButton from './BackButton';
import { CurrentUserProvider } from '../../context/CurrentUserProvider';
import { useCurrentUser } from '../../context/currentUserContext';
import { canAny } from '../../auth/permissions';
import { permissionsForPath } from '../../auth/pageAccess';
import NoAccess from './NoAccess';
import ApiErrorNotice from '../shared/ApiErrorNotice';
import { useDesktopViewport } from '../../hooks/useDesktopViewport';
import { saveMenuOpen, savedMenuOpen } from '../../utils/menuMemory';
import './AppLayout.scss';

const pagesWithOwnBackButton = ['/issues/new', '/mpdsr'];

function GuardedPage() {
  const { pathname } = useLocation();
  const { currentUser, ready, setupFailed, reloadSetup } = useCurrentUser();
  const needed = permissionsForPath(pathname);

  // Without the user list, "no MPDSR role" would be wrong: say the server can't be reached.
  if (ready && setupFailed) {
    return <ApiErrorNotice onRetry={reloadSetup} />;
  }

  if (ready && currentUser === null) {
    return <NoAccess noRole />;
  }
  if (ready && currentUser?.active === false) {
    return <NoAccess deactivated />;
  }
  if (ready && needed.length > 0 && !canAny(currentUser, needed)) {
    return <NoAccess />;
  }
  return (
    <Fragment key={currentUser?.id}>
      <Outlet />
    </Fragment>
  );
}

function AppLayout() {
  const { pathname } = useLocation();
  // On a phone, show the same layout as on a computer, scaled to fit.
  useDesktopViewport();
  // On a wide screen the side menu starts as it was last left; the menu button opens or closes it.
  const [wideMenuOpen, setWideMenuOpen] = useState(savedMenuOpen);

  function toggleWideMenu() {
    const next = !wideMenuOpen;
    saveMenuOpen(next);
    setWideMenuOpen(next);
  }

  return (
    <CurrentUserProvider>
      <div className={wideMenuOpen ? 'mpdsr-app' : 'mpdsr-app mpdsr-app--menu-closed'}>
        <MPDSRTopbar wideMenuOpen={wideMenuOpen} onToggleWideMenu={toggleWideMenu} />
        <Theme as={Content} theme="g10" className="app-content">
          <GuardedPage />
          {!pagesWithOwnBackButton.includes(pathname) && <BackButton />}
        </Theme>
        <ToastHost />
      </div>
    </CurrentUserProvider>
  );
}

export default AppLayout;
