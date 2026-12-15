import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button, Checkbox, Form, InlineNotification, Select, SelectItem, Stack, TextInput } from '@carbon/react';
import {
  createFacility,
  facilityLevels,
  facilityOwnerships,
  facilityTypes,
  getFacility,
  updateFacility,
  type Facility,
  type FacilityDraft,
} from '../services/facilityApi';
import { listCounties, listSubCounties } from '../services/platformApi';
import { messageOf, useAsync } from '../hooks/useAsync';
import { useKeyedAsync } from '../hooks/useKeyedAsync';
import { fieldOfError, type FacilityField as Field } from '../utils/facilityErrors';
import AdminBackButton from '../components/AdminBackButton';
import BusyButton from '../../components/BusyButton';
import '../facilities.scss';

type FormDraft = FacilityDraft & { countyId: string };

const empty: FormDraft = {
  name: '',
  mflCode: '',
  countyId: '',
  subCountyId: '',
  level: '',
  type: '',
  ownership: '',
  isActive: true,
};

function draftOf(facility: Facility): FormDraft {
  return {
    name: facility.name,
    mflCode: facility.mflCode,
    countyId: facility.subCounty?.countyId ?? facility.subCounty?.county?.id ?? '',
    subCountyId: facility.subCountyId,
    level: facility.level,
    type: facility.type ?? '',
    ownership: facility.ownership ?? '',
    isActive: facility.isActive,
  };
}

// Adds a facility, or edits one (/platform/facilities/:id/edit).
// Counties and sub-counties come from the existing location records; none are created here.
function FacilityForm({ facility }: { facility: Facility | null }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<FormDraft>(facility ? draftOf(facility) : empty);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [serverField, setServerField] = useState<{ field: Field; message: string } | null>(null);

  const counties = useAsync(listCounties, []);
  const subCounties = useKeyedAsync(draft.countyId, () => (draft.countyId ? listSubCounties(draft.countyId) : Promise.resolve([])), []);

  const problems: Record<Field, string> = {
    name: draft.name.trim() ? '' : 'Enter the facility name.',
    mflCode: draft.mflCode.trim() ? '' : 'Enter the MFL code.',
    countyId: draft.countyId ? '' : 'Choose the county.',
    subCountyId: draft.subCountyId ? '' : 'Choose the sub-county.',
    level: draft.level ? '' : 'Choose the level.',
    type: '',
    ownership: '',
  };
  const shown = (field: Field) => (tried && problems[field]) || (serverField?.field === field ? serverField.message : '');
  const set = (changes: Partial<FormDraft>) => {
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
      const saved = facility ? await updateFacility(facility, draft) : await createFacility(draft);
      // Replace the form, so Back from the facility's page skips it.
      navigate(`/platform/facilities/${saved.id}`, {
        replace: true,
        state: { notice: facility ? 'Changes saved.' : `${saved.name} was added.` },
      });
    } catch (err) {
      const field = fieldOfError(err);
      if (field) setServerField({ field, message: messageOf(err) });
      else setError(messageOf(err));
      setSaving(false);
    }
  }

  const back = facility ? `/platform/facilities/${facility.id}` : '/platform/facilities';

  return (
    <section className="platform-form facility-form">
      <AdminBackButton fallback={back} />
      <h2>{facility ? `Edit ${facility.name}` : 'Add facility'}</h2>
      <p className="platform__hint">The MFL code must be unique. The facility goes under an existing county and sub-county.</p>
      {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't save the facility" subtitle={error} />}
      <Form onSubmit={submit} noValidate>
        <Stack gap={5}>
          <TextInput
            id="facility-name"
            labelText="Facility name"
            value={draft.name}
            maxLength={200}
            invalid={Boolean(shown('name'))}
            invalidText={shown('name')}
            onChange={(event) => set({ name: event.target.value })}
          />
          <TextInput
            id="facility-mfl"
            labelText="MFL code"
            value={draft.mflCode}
            maxLength={50}
            invalid={Boolean(shown('mflCode'))}
            invalidText={shown('mflCode')}
            onChange={(event) => set({ mflCode: event.target.value })}
          />
          <div className="facility-form__pair">
            <Select
              id="facility-form-county"
              labelText="County"
              value={draft.countyId}
              invalid={Boolean(shown('countyId'))}
              invalidText={shown('countyId')}
              onChange={(event) => set({ countyId: event.target.value, subCountyId: '' })}
            >
              <SelectItem value="" text="Choose a county" />
              {counties.data.map((county) => (
                <SelectItem key={county.id} value={county.id} text={county.name} />
              ))}
            </Select>
            <Select
              id="facility-form-sub-county"
              labelText="Sub-county"
              value={draft.subCountyId}
              disabled={!draft.countyId}
              invalid={Boolean(shown('subCountyId'))}
              invalidText={shown('subCountyId')}
              onChange={(event) => set({ subCountyId: event.target.value })}
            >
              <SelectItem value="" text={draft.countyId ? 'Choose a sub-county' : 'Choose a county first'} />
              {subCounties.data.map((subCounty) => (
                <SelectItem key={subCounty.id} value={subCounty.id} text={subCounty.name} />
              ))}
            </Select>
          </div>
          <Select
            id="facility-form-level"
            labelText="Level"
            value={draft.level}
            invalid={Boolean(shown('level'))}
            invalidText={shown('level')}
            onChange={(event) => set({ level: event.target.value as FacilityDraft['level'] })}
          >
            <SelectItem value="" text="Choose the level" />
            {facilityLevels.map((level) => (
              <SelectItem key={level} value={level} text={level} />
            ))}
          </Select>
          <div className="facility-form__pair">
            <Select
              id="facility-form-type"
              labelText="Type (optional)"
              value={draft.type}
              invalid={Boolean(shown('type'))}
              invalidText={shown('type')}
              onChange={(event) => set({ type: event.target.value as FacilityDraft['type'] })}
            >
              <SelectItem value="" text="Not set" />
              {facilityTypes.map((type) => (
                <SelectItem key={type} value={type} text={type} />
              ))}
            </Select>
            <Select
              id="facility-form-ownership"
              labelText="Ownership (optional)"
              value={draft.ownership}
              invalid={Boolean(shown('ownership'))}
              invalidText={shown('ownership')}
              onChange={(event) => set({ ownership: event.target.value as FacilityDraft['ownership'] })}
            >
              <SelectItem value="" text="Not set" />
              {facilityOwnerships.map((ownership) => (
                <SelectItem key={ownership} value={ownership} text={ownership} />
              ))}
            </Select>
          </div>
          {!facility && (
            <Checkbox
              id="facility-form-active"
              labelText="Active (can be chosen when giving people a role)"
              checked={draft.isActive}
              onChange={(_, { checked }) => set({ isActive: checked })}
            />
          )}
          <div className="platform-form__actions">
            <Button kind="secondary" onClick={() => navigate(back)}>
              Cancel
            </Button>
            <BusyButton busy={saving} busyText="Saving..." type="submit" disabled={saving}>
              {facility ? 'Save changes' : 'Add facility'}
            </BusyButton>
          </div>
        </Stack>
      </Form>
    </section>
  );
}

// Loads the facility first when editing; adding starts with an empty form.
function FacilityFormPage() {
  const { id } = useParams();
  const facility = useKeyedAsync(id ?? 'new', () => (id ? getFacility(id) : Promise.resolve(null)), null);

  if (id && facility.loading && facility.firstLoad) return <section className="platform-form">Loading...</section>;
  if (id && !facility.data) {
    return (
      <section className="platform-form">
        <AdminBackButton fallback="/platform/facilities" />
        <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load the facility" subtitle={facility.error || 'It may have been removed.'} />
      </section>
    );
  }
  return <FacilityForm key={facility.data?.id ?? 'new'} facility={facility.data} />;
}

export default FacilityFormPage;
