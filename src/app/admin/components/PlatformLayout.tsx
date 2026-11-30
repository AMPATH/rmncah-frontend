import { useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router';
import { InlineLoading, InlineNotification, Theme } from '@carbon/react';
import { ArrowLeft } from '@carbon/icons-react';
import { canManageUsers } from '../services/platformApi';
import '../admin.scss';

// Frame for platform administration. Only a System Administrator gets past it.
function PlatformLayout() {
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void canManageUsers().then((result) => {
      if (!cancelled) setAllowed(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Theme theme="g10" className="platform">
      <header className="platform__header">
        <Link to="/" className="platform__back">
          <ArrowLeft size={16} aria-hidden="true" /> Programmes
        </Link>
        <p className="platform__eyebrow">AMPATH · RMNCAH PROGRAMMES</p>
        <h1>Platform administration</h1>
      </header>
      <main className="platform__content">
        {allowed === null && <InlineLoading description="Checking your access..." />}
        {allowed === false && (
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
