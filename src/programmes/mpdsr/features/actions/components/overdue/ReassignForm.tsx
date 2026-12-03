import { Button, DatePicker, DatePickerInput, Select, SelectItem, TextArea } from '@carbon/react';
import type { FormEvent } from 'react';
import type { Level } from '../../../issues/types/issue.types';
import { levelLabels } from '../../../recommendations/utils/levels';
import { toIsoDate } from '../../../../utils/dates';

export interface PersonChoice {
  id: string;
  label: string;
}

interface ReassignFormProps {
  newResponsiblePersonId: string;
  newCompletionDate: string;
  reason: string;
  people: PersonChoice[];
  // On the backend the new person is chosen by level first.
  levels?: Level[];
  level?: Level | '';
  loadingPeople?: boolean;
  onLevelChange?: (value: Level | '') => void;
  today: string;
  showErrors: boolean;
  blockedBecause: string;
  busy: boolean;
  onPersonChange: (value: string) => void;
  onCompletionDateChange: (value: string) => void;
  onReasonChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

function ReassignForm({
  newResponsiblePersonId,
  newCompletionDate,
  reason,
  people,
  levels,
  level = '',
  loadingPeople = false,
  onLevelChange,
  today,
  showErrors,
  blockedBecause,
  busy,
  onPersonChange,
  onCompletionDateChange,
  onReasonChange,
  onSubmit,
}: ReassignFormProps) {
  const disabled = blockedBecause !== '';
  const byLevel = levels !== undefined;
  const needsLevel = byLevel && level === '';
  const peopleHint = needsLevel
    ? 'Choose the level first'
    : loadingPeople
      ? 'Loading people…'
      : people.length === 0
        ? byLevel
          ? 'No one can take it at this level'
          : 'No one else works in this county'
        : byLevel
          ? 'People who can take it at this level'
          : 'People in the county where the issue was logged';

  return (
    <form className="form-card form-stack" onSubmit={onSubmit}>
      <h2 className="form-section-title">PCN coordinator reassigns</h2>

      {byLevel && (
        <Select
          id="reassignLevel"
          labelText="Level"
          value={level}
          disabled={disabled}
          onChange={(event) => onLevelChange?.(event.target.value as Level | '')}
          invalid={showErrors && level === ''}
          invalidText="Choose the level"
        >
          <SelectItem value="" text="Select level" />
          {levels.map((choice) => (
            <SelectItem key={choice} value={choice} text={levelLabels[choice]} />
          ))}
        </Select>
      )}

      <Select
        id="newResponsiblePerson"
        labelText="New responsible person"
        value={newResponsiblePersonId}
        disabled={disabled || needsLevel || loadingPeople}
        onChange={(event) => onPersonChange(event.target.value)}
        invalid={showErrors && !needsLevel && newResponsiblePersonId === ''}
        invalidText="Choose the new responsible person"
        helperText={peopleHint}
      >
        <SelectItem value="" text="Select person" />
        {people.map((person) => (
          <SelectItem key={person.id} value={person.id} text={person.label} />
        ))}
      </Select>

      <DatePicker
        datePickerType="single"
        dateFormat="Y-m-d"
        minDate={today}
        value={newCompletionDate}
        onChange={(dates) => onCompletionDateChange(toIsoDate(dates[0]))}
      >
        <DatePickerInput
          id="newCompletionDate"
          labelText="New completion date"
          placeholder="yyyy-mm-dd"
          pattern="\d{4}-\d{2}-\d{2}"
          disabled={disabled}
          invalid={showErrors && newCompletionDate === ''}
          invalidText="Enter the new completion date"
        />
      </DatePicker>

      <TextArea
        id="reassignReason"
        labelText="Reason or instructions"
        rows={3}
        value={reason}
        disabled={disabled}
        onChange={(event) => onReasonChange(event.target.value)}
        required
      />

      <div>
        <Button type="submit" disabled={disabled || busy}>
          {busy ? 'Saving…' : 'Reassign'}
        </Button>
      </div>
      {blockedBecause && <p className="field-hint">{blockedBecause}</p>}
    </form>
  );
}

export default ReassignForm;
