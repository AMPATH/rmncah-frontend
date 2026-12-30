import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button, Form, InlineNotification, Stack, TextInput } from '@carbon/react';
import { createUser, type NewUser } from '../services/platformApi';
import { EMAIL_PATTERN } from '../../auth/utils/passwordRules';
import { messageOf } from '../hooks/useAsync';
import AdminBackButton from '../components/AdminBackButton';
import BusyButton from '../../components/BusyButton';

const empty: NewUser = { firstName: '', lastName: '', email: '', phoneNumber: '' };

// Creates an account; the backend emails the person an invitation to set their password.
function NewPlatformUserPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<NewUser>(empty);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const problems = {
    firstName: user.firstName.trim() ? '' : 'Enter a first name.',
    lastName: user.lastName.trim() ? '' : 'Enter a last name.',
    email: EMAIL_PATTERN.test(user.email.trim()) ? '' : 'Enter a valid email address.',
  };
  const set = (changes: Partial<NewUser>) => setUser((current) => ({ ...current, ...changes }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (Object.values(problems).some(Boolean)) return;
    setSaving(true);
    setError('');
    try {
      const created = await createUser(user);
      // Replace the form, so Back from the new user's page skips it.
      navigate(`/platform/users/${created.id}`, {
        replace: true,
        state:
          created.invitationSent === false
            ? { warning: `The account was created, but the email to ${created.email} was not sent. Use Resend invitation.` }
            : { notice: `Invitation sent to ${created.email}. Now give them a role.` },
      });
    } catch (err) {
      setError(messageOf(err));
      setSaving(false);
    }
  }

  return (
    <section className="platform-form">
      <AdminBackButton fallback="/platform/users" />
      <h1>Add user</h1>
      <p className="platform__hint">They get an email with a link to set their password. The link works for 24 hours.</p>
      {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't add the user" subtitle={error} />}
      <Form onSubmit={submit} noValidate>
        <Stack gap={5}>
          <TextInput
            id="new-first-name"
            labelText="First name"
            value={user.firstName}
            invalid={tried && Boolean(problems.firstName)}
            invalidText={problems.firstName}
            onChange={(event) => set({ firstName: event.target.value })}
          />
          <TextInput
            id="new-last-name"
            labelText="Last name"
            value={user.lastName}
            invalid={tried && Boolean(problems.lastName)}
            invalidText={problems.lastName}
            onChange={(event) => set({ lastName: event.target.value })}
          />
          <TextInput
            id="new-email"
            type="email"
            labelText="Email"
            value={user.email}
            invalid={tried && Boolean(problems.email)}
            invalidText={problems.email}
            onChange={(event) => set({ email: event.target.value })}
          />
          <TextInput
            id="new-phone"
            labelText="Phone number (optional)"
            value={user.phoneNumber ?? ''}
            onChange={(event) => set({ phoneNumber: event.target.value })}
          />
          <div className="platform-form__actions">
            <Button kind="secondary" onClick={() => navigate('/platform/users')}>
              Cancel
            </Button>
            <BusyButton busy={saving} busyText="Sending invitation..." type="submit" disabled={saving}>
              Add and send invitation
            </BusyButton>
          </div>
        </Stack>
      </Form>
    </section>
  );
}

export default NewPlatformUserPage;
