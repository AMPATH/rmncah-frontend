import { Navigate, useNavigate } from 'react-router';
import { Button, ClickableTile, InlineLoading, InlineNotification, Theme } from '@carbon/react';
import { ArrowRight } from '@carbon/icons-react';
import { useAuth } from '../auth/hooks/useAuth';
import { useDestinations } from './useDestinations';
import './ProgrammeSelectPage.scss';

function ProgrammeSelectPage() {
  const navigate = useNavigate();
  const { state, signOut } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const firstName = user?.firstName ?? '';
  // Numbered in the order shown: 01, 02, 03.
  const { destinations: tiles, checked: adminChecked } = useDestinations();

  // Someone who can go to only one place skips this page and goes straight there.
  if (adminChecked && tiles.length === 1) return <Navigate to={tiles[0].path} replace />;

  return (
    <Theme theme="g10" className="programme-select">
      <main className="programme-select__content">
        <header className="programme-select__header">
          <p className="programme-select__eyebrow">
            AMPATH · RMNCAH PROGRAMMES
          </p>
          <h1>{firstName ? `Welcome, ${firstName}` : 'Welcome'}</h1>
          <p className="programme-select__subtitle">
            Select a programme to continue to your workspace.
          </p>
        </header>

        <section
          className="programme-select__options"
          aria-label="Available programmes"
        >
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
          {adminChecked && tiles.map((programme, index) => (
            <ClickableTile
              key={programme.path}
              className="programme-select__tile"
              href={programme.path}
              onClick={(event) => {
                event.preventDefault();
                navigate(programme.path);
              }}
            >
              <div className="programme-select__tile-content">
                <span className="programme-select__number">
                  {String(index + 1).padStart(2, '0')}
                </span>

                <div className="programme-select__details">
                  <h2>{programme.name}</h2>
                  <p className="programme-select__fullname">
                    {programme.fullName}
                  </p>
                  <p className="programme-select__description">
                    {programme.description}
                  </p>
                </div>

                <ArrowRight
                  size={24}
                  className="programme-select__arrow"
                  aria-hidden="true"
                />
              </div>
            </ClickableTile>
          ))}
        </section>

        <footer className="programme-select__footer">
          <p>Maternal and Newborn Health Programmes</p>
          <p>AMPATH</p>
          <span className="programme-select__account">
            <Button kind="ghost" size="sm" onClick={() => navigate('/change-password')}>
              Change password
            </Button>
            <Button kind="ghost" size="sm" onClick={() => navigate('/sessions')}>
              Signed-in devices
            </Button>
            <Button kind="ghost" size="sm" onClick={() => void signOut()}>
              Sign out
            </Button>
          </span>
        </footer>
      </main>
    </Theme>
  );
}

export default ProgrammeSelectPage;
