import { Button, Content, InlineNotification, Theme } from '@carbon/react';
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
import { reasonOf } from '../../utils/problems';
import { useDesktopViewport } from '../../hooks/useDesktopViewport';
import { saveMenuOpen, savedMenuOpen } from '../../utils/menuMemory';
import './AppLayout.scss';

const pagesWithOwnBackButton = ['/issues/new', '/mpdsr'];

// Some place lists failed: the page still works at the person's own places; this says what's missing.
function PlacesWarning({ problem, onRetry }: { problem: unknown; onRetry: () => void }) {
  return (
    <div className="form-block no-print">
      <InlineNotification
        kind="warning"
        lowContrast
        hideCloseButton
        title="Some place lists couldn't be loaded."
        subtitle={`${reasonOf(problem)} You can keep working at your own places; filters by other places may be incomplete.`}
      />
      <Button kind="ghost" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function GuardedPage() {
  const { pathname } = useLocation();
  const { currentUser, ready, setupFailed, setupError, placesProblem, reloadSetup, placeChoice } = useCurrentUser();
  const needed = permissionsForPath(pathname);

  // Nothing at all could be loaded about the places: say why (no answer, not allowed, ...).
  if (ready && setupFailed) {
    return <ApiErrorNotice error={setupError} onRetry={reloadSetup} />;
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
    // Keyed by person and place: after a switch, every page starts again and loads for the new place.
    <Fragment key={`${currentUser?.id ?? ''}:${placeChoice?.chosen?.organizationAssignmentId ?? ''}`}>
      {ready && placesProblem !== undefined && <PlacesWarning problem={placesProblem} onRetry={reloadSetup} />}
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
