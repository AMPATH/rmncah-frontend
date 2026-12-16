import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { Form, InlineNotification, PasswordInput, TextInput } from '@carbon/react';
import { AuthError } from '../services/authApi';
import { useAuth } from '../hooks/useAuth';
import { EMAIL_PATTERN } from '../utils/passwordRules';
import { resolvePostLoginPath } from '../utils/programmeAccess';
import AuthLayout from '../components/AuthLayout';
import BusyButton from '../../components/BusyButton';

interface LoginState {
  from?: string;
  notice?: string;
}

function LoginPage() {
  const { state, signIn } = useAuth();
  const location = useLocation();
  const { from = '/', notice = '' } = (location.state as LoginState | null) ?? {};

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (state.status === 'signedIn') {
    return <Navigate to={resolvePostLoginPath(from, state.user)} replace />;
  }

  const emailError = email.trim() === '' ? 'Enter your email' : EMAIL_PATTERN.test(email.trim()) ? '' : 'Enter a valid email';
  const passwordError = password === '' ? 'Enter your password' : '';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    setError('');
    if (emailError || passwordError) return;

    setBusy(true);
    try {
      await signIn(email.trim(), password);
      // Redirect happens in the signed-in guard above, which checks the user's access.
    } catch (err) {
      setPassword('');
      setError(
        err instanceof AuthError && err.status === 401
          ? 'Invalid email or password.'
          : err instanceof AuthError
            ? err.message
            : 'Something went wrong. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <Form className="login__form" onSubmit={handleSubmit} noValidate aria-labelledby="login-title">
        <div>
          <h2 id="login-title">Sign in</h2>
          <p className="login__hint">Use the email your administrator invited.</p>
        </div>

        {notice && !error && (
          <InlineNotification kind="success" title={notice} role="status" hideCloseButton lowContrast />
        )}
        {error && <InlineNotification kind="error" title={error} role="alert" hideCloseButton lowContrast />}

        <TextInput
          id="login-email"
          labelText="Email"
          type="email"
          autoComplete="username"
          placeholder="name@example.com"
          size="md"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          invalid={tried && emailError !== ''}
          invalidText={emailError}
          disabled={busy}
        />

        <PasswordInput
          id="login-password"
          labelText="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          size="md"
          hidePasswordLabel="Hide password"
          showPasswordLabel="Show password"
          tooltipAlignment="end"
          tooltipPosition="bottom"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          invalid={tried && passwordError !== ''}
          invalidText={passwordError}
          disabled={busy}
        />

        <BusyButton busy={busy} busyText="Signing in..." type="submit" className="login__submit" disabled={busy}>
          Sign in
        </BusyButton>

        <Link to="/forgot-password" className="login__link">
          Forgot password?
        </Link>
      </Form>
    </AuthLayout>
  );
}

export default LoginPage;