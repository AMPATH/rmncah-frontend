import type { ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { Theme } from '@carbon/react';
import { ArrowLeft, Devices, Password } from '@carbon/icons-react';
import AmpathLogo from '../../components/AmpathLogo';
import AccountMenu from '../../components/AccountMenu';
import { useAuth } from '../hooks/useAuth';
import { backLabel, backPath } from '../utils/backPath';
import '../auth.scss';

// The "Manage account" pages: a blue bar like the rest of the app, a way back to where the person
// came from, and a tab for each account page.
function AccountLayout({ children }: { children: ReactNode }) {
  const { state, signOut } = useAuth();
  const navigate = useNavigate();
  const back = backPath(useLocation().state);
  const user = state.status === 'signedIn' ? state.user : null;
  // Keeps the way back when moving between the tabs.
  const keep = { state: { from: back } };

  return (
    <Theme theme="g10" className="account-page">
      <header className="account-page__bar">
        <span className="account-page__brand">
          <AmpathLogo height={24} />
          <span className="account-page__divider" aria-hidden="true" />
          <span>Manage account</span>
        </span>
        {user && (
          <AccountMenu
            name={`${user.firstName} ${user.lastName}`.trim()}
            email={user.email}
            accountLinks={[
              { label: 'Change password', icon: Password, onSelect: () => navigate('/change-password', keep) },
              { label: 'Signed-in devices', icon: Devices, onSelect: () => navigate('/sessions', keep) },
            ]}
            onLogOut={() => void signOut()}
          />
        )}
      </header>

      <main className="account-page__content">
        <Link to={back} className="account-page__back">
          <ArrowLeft size={16} aria-hidden="true" />
          {backLabel(back)}
        </Link>
        <h1 className="account-page__title">Manage account</h1>
        <nav className="account-page__tabs" aria-label="Account pages">
          <NavLink to="/change-password" state={keep.state} className="account-page__tab">
            Change password
          </NavLink>
          <NavLink to="/sessions" state={keep.state} className="account-page__tab">
            Signed-in devices
          </NavLink>
        </nav>
        {children}
      </main>
    </Theme>
  );
}

export default AccountLayout;
