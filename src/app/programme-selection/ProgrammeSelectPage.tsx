import { Navigate, useNavigate } from 'react-router';
import { ClickableTile, InlineLoading, InlineNotification, Theme } from '@carbon/react';
import { ArrowRight, Devices, Password } from '@carbon/icons-react';
import AccountMenu from '../components/AccountMenu';
import AmpathLogo from '../components/AmpathLogo';
import { useAuth } from '../auth/hooks/useAuth';
import { useDestinations } from './useDestinations';
import './ProgrammeSelectPage.scss';

// The letter in the small square on each card. Manage users gets "U" so it doesn't match MPDSR.
const badgeOf = (path: string, name: string) => (path.startsWith('/platform') ? 'U' : name.charAt(0));

// The welcome page: a blue band with the AMPATH logo, the account menu and a greeting, and a card for each
// programme the person can open, sitting half on the band.
function ProgrammeSelectPage() {
  const navigate = useNavigate();
  const { state, signOut } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const firstName = user?.firstName ?? '';
  const { destinations: tiles, checked: adminChecked } = useDestinations();

  // Someone who can go to only one place skips this page and goes straight there.
  if (adminChecked && tiles.length === 1) return <Navigate to={tiles[0].path} replace />;

  return (
    <Theme theme="g10" className="programme-select">
      <header className="programme-select__band">
        <div className="programme-select__bar">
          <AmpathLogo height={26} />
          <AccountMenu
            name={user ? `${user.firstName} ${user.lastName}`.trim() : ''}
            email={user?.email}
            accountLinks={[
              { label: 'Change password', icon: Password, onSelect: () => navigate('/change-password') },
              { label: 'Signed-in devices', icon: Devices, onSelect: () => navigate('/sessions') },
            ]}
            onLogOut={() => void signOut()}
          />
        </div>
        <div className="programme-select__greeting">
          <h1>{firstName ? `Welcome, ${firstName}` : 'Welcome'}</h1>
          <p>Select a programme to continue to your workspace.</p>
        </div>
      </header>

      <main className="programme-select__content">
        <section className="programme-select__options" aria-label="Available programmes">
          {!adminChecked && <InlineLoading description="Loading your programmes…" />}
          {tiles.length === 0 && adminChecked && (
            <InlineNotification
              kind="info"
              lowContrast
              hideCloseButton
              title="No programmes yet"
              subtitle="Your account has no programme roles. Ask your system administrator for access."
            />
          )}
          {adminChecked &&
            tiles.map((programme) => (
              <ClickableTile
                key={programme.path}
                className="programme-select__tile"
                href={programme.path}
                onClick={(event) => {
                  event.preventDefault();
                  navigate(programme.path);
                }}
              >
                <span className="programme-select__icon" aria-hidden="true">
                  {badgeOf(programme.path, programme.name)}
                </span>
                <h2>{programme.name}</h2>
                <p className="programme-select__fullname">{programme.fullName}</p>
                <p className="programme-select__description">{programme.description}</p>
                <span className="programme-select__open">
                  Open
                  <ArrowRight size={16} aria-hidden="true" />
                </span>
              </ClickableTile>
            ))}
        </section>
      </main>
    </Theme>
  );
}

export default ProgrammeSelectPage;
