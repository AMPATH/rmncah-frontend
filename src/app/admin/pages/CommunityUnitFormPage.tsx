import { useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Button, Form, InlineNotification, Select, SelectItem, Stack, TextInput } from '@carbon/react';
import { AuthError } from '../../auth/services/authApi';
import { createUnit, getFacility, getUnit, listActiveFacilitiesIn, updateUnit, type CommunityUnit, type Facility } from '../services/facilityApi';
import { listCounties, listSubCounties } from '../services/platformApi';
import { messageOf, useAsync } from '../hooks/useAsync';
import { useKeyedAsync } from '../hooks/useKeyedAsync';
import AdminBackButton from '../components/AdminBackButton';
import BusyButton from '../../components/BusyButton';
import '../facilities.scss';

type Field = 'name' | 'code' | 'facilityId';

interface Draft {
  name: string;
  code: string;
  countyId: string;
  subCountyId: string;
  facilityId: string;
}

// Which field a backend error is about: a 409 is a name already used under that facility;
// "Facility not found or is inactive" is about the facility.
function fieldOf(error: unknown): Field | null {
  if (!(error instanceof AuthError)) return null;
  if (error.status === 409 && /already exists/i.test(error.message)) return 'name';
  if (/facility/i.test(error.message) && (error.status === 404 || error.status === 400)) return 'facilityId';
  if (error.status === 400 && /^code/i.test(error.message)) return 'code';
  if (error.status === 400 && /^name/i.test(error.message)) return 'name';
  return null;
}

// Adds a Community Unit under an active facility, or edits its name and code.
// When editing, the parent facility stays as it is.
function UnitForm({ unit, parent }: { unit: CommunityUnit | null; parent: Facility | null }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>({
    name: unit?.name ?? '',
    code: unit?.code ?? '',
    countyId: parent?.subCounty?.countyId ?? parent?.subCounty?.county?.id ?? '',
    subCountyId: parent?.subCountyId ?? '',
    facilityId: unit?.facilityId ?? parent?.id ?? '',
  });
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [serverField, setServerField] = useState<{ field: Field; message: string } | null>(null);

  const counties = useAsync(listCounties, []);
  const subCounties = useKeyedAsync(draft.countyId, () => (draft.countyId ? listSubCounties(draft.countyId) : Promise.resolve([])), []);
  const facilities = useKeyedAsync(draft.subCountyId, () => (draft.subCountyId ? listActiveFacilitiesIn(draft.subCountyId) : Promise.resolve([])), []);

  const problems: Record<Field, string> = {
    name: draft.name.trim() ? '' : 'Enter the Community Unit name.',
    code: '',
    facilityId: draft.facilityId ? '' : 'Choose the facility it belongs to.',
  };
  const shown = (field: Field) => (tried && problems[field]) || (serverField?.field === field ? serverField.message : '');
  const set = (changes: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setServerField(null);
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (Object.values(problems).some(Boolean)) return;
    setSaving(true);
    setError('');
    setServerField(null);
    try {
      const saved = unit ? await updateUnit(unit, draft) : await createUnit(draft);
      navigate(`/platform/community-units/${saved.id}`, {
        replace: true,
        state: { notice: unit ? 'Changes saved.' : `${saved.name} was added.` },
      });
    } catch (err) {
      const field = fieldOf(err);
      if (field) setServerField({ field, message: messageOf(err) });
      else setError(messageOf(err));
      setSaving(false);
    }
  }

  const back = unit ? `/platform/community-units/${unit.id}` : parent ? `/platform/facilities/${parent.id}` : '/platform/community-units';

  return (
    <section className="platform-form facility-form">
      <AdminBackButton fallback={back} />
      <h1>{unit ? `Edit ${unit.name}` : 'Add Community Unit'}</h1>
      <p className="platform__hint">The name must be unique under its facility. Only active facilities can be chosen.</p>
      {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't save the Community Unit" subtitle={error} />}
      <Form onSubmit={submit} noValidate>
        <Stack gap={5}>
          <TextInput
            id="unit-name"
            labelText="Community Unit name"
            value={draft.name}
            maxLength={150}
            invalid={Boolean(shown('name'))}
            invalidText={shown('name')}
            onChange={(event) => set({ name: event.target.value })}
          />
          <TextInput
            id="unit-code"
            labelText="CU code (optional)"
            value={draft.code}
            maxLength={30}
            invalid={Boolean(shown('code'))}
            invalidText={shown('code')}
            onChange={(event) => set({ code: event.target.value })}
          />
          {unit ? (
            <div className="facility-form__parent">
              <span className="cds--label">Facility</span>
              <p>
                {unit.facility ? `${unit.facility.name} (MFL ${unit.facility.mflCode})` : '—'}
                <span className="platform__muted"> · stays the same when editing</span>
              </p>
            </div>
          ) : (
            <>
              <div className="facility-form__pair">
                <Select
                  id="unit-form-county"
                  labelText="County"
                  value={draft.countyId}
                  onChange={(event) => set({ countyId: event.target.value, subCountyId: '', facilityId: '' })}
                >
                  <SelectItem value="" text="Choose a county" />
                  {counties.data.map((county) => (
                    <SelectItem key={county.id} value={county.id} text={county.name} />
                  ))}
                </Select>
                <Select
                  id="unit-form-sub-county"
                  labelText="Sub-county"
                  value={draft.subCountyId}
                  disabled={!draft.countyId}
                  onChange={(event) => set({ subCountyId: event.target.value, facilityId: '' })}
                >
                  <SelectItem value="" text={draft.countyId ? 'Choose a sub-county' : 'Choose a county first'} />
                  {subCounties.data.map((subCounty) => (
                    <SelectItem key={subCounty.id} value={subCounty.id} text={subCounty.name} />
                  ))}
                </Select>
              </div>
              <Select
                id="unit-form-facility"
                labelText="Facility"
                value={draft.facilityId}
                disabled={!draft.subCountyId}
                invalid={Boolean(shown('facilityId'))}
                invalidText={shown('facilityId')}
                onChange={(event) => set({ facilityId: event.target.value })}
              >
                <SelectItem
                  value=""
                  text={
                    !draft.subCountyId
                      ? 'Choose a sub-county first'
                      : facilities.loading
                        ? 'Loading facilities...'
                        : facilities.data.length === 0
                          ? 'No active facilities in this sub-county'
                          : 'Choose the facility'
                  }
                />
                {facilities.data.map((facility) => (
                  <SelectItem key={facility.id} value={facility.id} text={`${facility.name} (MFL ${facility.mflCode})`} />
                ))}
              </Select>
            </>
          )}
          <div className="platform-form__actions">
            <Button kind="secondary" onClick={() => navigate(back)}>
              Cancel
            </Button>
            <BusyButton busy={saving} busyText="Saving..." type="submit" disabled={saving}>
              {unit ? 'Save changes' : 'Add Community Unit'}
            </BusyButton>
          </div>
        </Stack>
      </Form>
    </section>
  );
}

// Editing loads the unit first. Adding from a facility's page (?facilityId=) starts with that facility chosen.
function CommunityUnitFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const facilityId = params.get('facilityId') ?? '';
  const unit = useKeyedAsync(id ?? 'new', () => (id ? getUnit(id) : Promise.resolve(null)), null);
  const parent = useKeyedAsync(id ? '' : facilityId, () => (!id && facilityId ? getFacility(facilityId) : Promise.resolve(null)), null);

  if (unit.firstLoad || parent.firstLoad) return <section className="platform-form">Loading...</section>;
  if (id && !unit.data) {
    return (
      <section className="platform-form">
        <AdminBackButton fallback="/platform/community-units" />
        <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load the Community Unit" subtitle={unit.error || 'It may have been removed.'} />
      </section>
    );
  }
  return <UnitForm key={unit.data?.id ?? `new-${parent.data?.id ?? ''}`} unit={unit.data} parent={parent.data?.isActive ? parent.data : null} />;
}

export default CommunityUnitFormPage;
