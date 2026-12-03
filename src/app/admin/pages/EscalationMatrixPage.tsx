import { useState, type FormEvent } from 'react';
import {
  Button,
  ComboBox,
  DataTableSkeleton,
  InlineNotification,
  NumberInput,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@carbon/react';
import {
  currentEntry,
  listAllFacilities,
  listEscalationMatrix,
  listUsers,
  saveEscalation,
  type BackendUser,
  type EscalationEntry,
  type Place,
} from '../services/platformApi';
import { messageOf, useAsync } from '../hooks/useAsync';

interface MatrixData {
  entries: EscalationEntry[];
  facilities: Place[];
  users: BackendUser[];
}

async function load(): Promise<MatrixData> {
  const [entries, facilities, users] = await Promise.all([listEscalationMatrix(), listAllFacilities(), listUsers()]);
  return { entries, facilities, users };
}

const DEFAULT_DAYS = 3;
const personName = (user: BackendUser) => `${user.firstName} ${user.lastName}`.trim();
const personLabel = (user: BackendUser | null | undefined) => (user ? `${personName(user)} · ${user.email}` : '');

// For each facility: who receives its escalated MPDSR work, and how many days a holder has to
// accept it before it moves to them.
function EscalationMatrixPage() {
  const { data, loading, error, reload } = useAsync(load, { entries: [], facilities: [], users: [] });
  const [facilityId, setFacilityId] = useState('');
  const [personId, setPersonId] = useState('');
  const [days, setDays] = useState(DEFAULT_DAYS);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState('');

  const facilityOf = (id: string) => data.facilities.find((facility) => facility.id === id);
  const userOf = (id: string) => data.users.find((user) => user.id === id);
  const current = facilityId ? currentEntry(data.entries, facilityId) : undefined;
  const inForce = data.entries
    .filter((entry) => entry.activeTo === null)
    .sort((a, b) => (facilityOf(a.facilityId)?.name ?? '').localeCompare(facilityOf(b.facilityId)?.name ?? ''));
  const daysValid = Number.isInteger(days) && days >= 1 && days <= 30;

  function chooseFacility(id: string) {
    setFacilityId(id);
    setSaved('');
    const entry = id ? currentEntry(data.entries, id) : undefined;
    setPersonId(entry?.escalateToUserId ?? '');
    setDays(entry?.acceptanceDays ?? DEFAULT_DAYS);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!facilityId || !personId || !daysValid) return;
    setBusy(true);
    setSaveError('');
    try {
      await saveEscalation(current, { facilityId, escalateToUserId: personId, acceptanceDays: days });
      setSaved(`Saved for ${facilityOf(facilityId)?.name ?? 'the facility'}.`);
      setTouched(false);
      reload();
    } catch (err) {
      setSaveError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="platform__title-row">
        <div>
          <h2>Escalation matrix</h2>
          <p className="platform__hint">
            For each facility: who receives its escalated MPDSR work (normally the PCN Coordinator), and how many days
            a holder has to accept work before it moves to them.
          </p>
        </div>
      </div>

      {error && (
        <div>
          <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load the escalation matrix" subtitle={error} />
          <Button kind="ghost" size="sm" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      <form className="platform-card platform-matrix-form" onSubmit={handleSave} noValidate>
        <h3>Set a facility</h3>
        <ComboBox<Place>
          id="matrixFacility"
          titleText="Facility"
          placeholder="Type to search"
          items={data.facilities}
          itemToString={(facility) => facility?.name ?? ''}
          selectedItem={facilityOf(facilityId) ?? null}
          onChange={({ selectedItem }) => chooseFacility(selectedItem?.id ?? '')}
          invalid={touched && !facilityId}
          invalidText="Choose the facility"
          disabled={loading}
        />
        <ComboBox<BackendUser>
          id="matrixPerson"
          titleText="Escalates to"
          helperText="Normally the PCN Coordinator for this facility"
          placeholder="Type to search"
          items={data.users}
          itemToString={personLabel}
          selectedItem={userOf(personId) ?? null}
          onChange={({ selectedItem }) => {
            setPersonId(selectedItem?.id ?? '');
            setSaved('');
          }}
          invalid={touched && !personId}
          invalidText="Choose who receives escalated work"
          disabled={loading}
        />
        <NumberInput
          id="matrixDays"
          label="Days to accept"
          helperText="From 1 to 30"
          min={1}
          max={30}
          value={days}
          onChange={(_event, { value }) => {
            setDays(Number(value));
            setSaved('');
          }}
          invalid={touched && !daysValid}
          invalidText="Enter a number of days from 1 to 30"
          disabled={loading}
        />
        {saveError && <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't save" subtitle={saveError} />}
        {saved && <InlineNotification kind="success" lowContrast hideCloseButton title={saved} />}
        <div className="platform-form__actions platform-form__actions--start">
          <Button type="submit" disabled={busy || loading}>
            {busy ? 'Saving…' : current ? 'Save changes' : 'Add to the matrix'}
          </Button>
        </div>
      </form>

      {loading ? (
        <DataTableSkeleton columnCount={3} rowCount={5} showHeader={false} showToolbar={false} />
      ) : (
        <TableContainer>
          <Table aria-label="Escalation matrix">
            <TableHead>
              <TableRow>
                <TableHeader>Facility</TableHeader>
                <TableHeader>Escalates to</TableHeader>
                <TableHeader>Days to accept</TableHeader>
                <TableHeader>Since</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {inForce.length === 0 && !error && (
                <TableRow>
                  <TableCell colSpan={4}>No facility is set yet. Without an entry, work waits 3 days.</TableCell>
                </TableRow>
              )}
              {inForce.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>
                    <button type="button" className="cds--link platform-link-button" onClick={() => chooseFacility(entry.facilityId)}>
                      {facilityOf(entry.facilityId)?.name ?? 'Unknown facility'}
                    </button>
                  </TableCell>
                  <TableCell>{personLabel(userOf(entry.escalateToUserId)) || 'Unknown person'}</TableCell>
                  <TableCell>{entry.acceptanceDays}</TableCell>
                  <TableCell className="platform__nowrap">{entry.activeFrom}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </section>
  );
}

export default EscalationMatrixPage;
