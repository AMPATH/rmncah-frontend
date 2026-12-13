import type { ReactNode } from 'react';
import { Theme } from '@carbon/react';
import mark from '../../../assets/ampath-mark.png';
import wordmark from '../../../assets/ampath-logo-white.png';
import '../auth.scss';

// Sign-in pages: the AMPATH shield and name on the blue side, the form on the other.
function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Theme theme="g10" className="login">
      <section className="login__intro">
        <div className="login__brand">
          <span className="login__mark">
            <img src={mark} alt="" />
          </span>
          <img className="login__wordmark" src={wordmark} alt="AMPATH" />
          <p className="login__lead">RMNCAH programmes</p>
        </div>
      </section>
      <main className="login__panel">{children}</main>
    </Theme>
  );
}

export default AuthLayout;
