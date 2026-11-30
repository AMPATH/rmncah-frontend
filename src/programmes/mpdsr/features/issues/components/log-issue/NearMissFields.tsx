import { DatePicker, DatePickerInput, Select, SelectItem, TextArea, TextInput } from '@carbon/react';
import { toIsoDate } from '../../../../utils/dates';
import type { NearMissInfo } from '../../types/nearMiss.types';
import { nearMissProblems, type NearMissField } from '../../utils/nearMiss';

interface NearMissFieldsProps {
  info: NearMissInfo;
  today: string;
  showErrors: boolean;
  onChange: (changes: Partial<NearMissInfo>) => void;
}

// A near miss: what happened to the mother, when, and how far along the pregnancy was.
function NearMissFields({ info, today, showErrors, onChange }: NearMissFieldsProps) {
  const problems = showErrors ? nearMissProblems(info, today) : {};
  const problem = (field: NearMissField) => ({ invalid: Boolean(problems[field]), invalidText: problems[field] });

  const date = (field: 'dateOfComplication' | 'dateOfAdmission' | 'dateOfDischarge', label: string, minDate?: string) => (
    <DatePicker
      datePickerType="single"
      dateFormat="Y-m-d"
      minDate={minDate || undefined}
      maxDate={today}
      value={info[field]}
      onChange={(dates) => onChange({ [field]: toIsoDate(dates[0]) })}
    >
      <DatePickerInput id={field} labelText={label} placeholder="yyyy-mm-dd" {...problem(field)} />
    </DatePicker>
  );

  return (
    <>
      <div className="form-row form-row--two">
        {date('dateOfComplication', 'Date of complication')}
        <Select
          id="periodOfComplication"
          labelText="Period of complication"
          value={info.periodOfComplication}
          onChange={(event) => onChange({ periodOfComplication: event.target.value })}
          required
          {...problem('periodOfComplication')}
        >
          <SelectItem value="" text="Select period" />
          <SelectItem value="antenatal" text="Antenatal" />
          <SelectItem value="intrapartum" text="Intrapartum" />
          <SelectItem value="postpartum" text="Postpartum" />
        </Select>
      </div>
      <div className="form-row form-row--two">
        {date('dateOfAdmission', 'Date of admission')}
        {date('dateOfDischarge', 'Date of discharge (optional)', info.dateOfAdmission)}
      </div>
      <div className="form-row form-row--two">
        <TextInput
          id="parity"
          labelText="Parity"
          helperText="Number of previous births"
          inputMode="numeric"
          value={info.parity}
          onChange={(event) => onChange({ parity: event.target.value })}
          {...problem('parity')}
        />
        <TextInput
          id="nearMissGestation"
          labelText="Gestation at complication, weeks (optional)"
          inputMode="numeric"
          value={info.gestationWeeks}
          onChange={(event) => onChange({ gestationWeeks: event.target.value })}
          {...problem('gestationWeeks')}
        />
      </div>
      <div className="form-block">
        <TextArea
          id="clinicalSummary"
          labelText="Clinical summary"
          helperText="What happened and how it was managed"
          rows={4}
          value={info.clinicalSummary}
          onChange={(event) => onChange({ clinicalSummary: event.target.value })}
          {...problem('clinicalSummary')}
        />
      </div>
    </>
  );
}

export default NearMissFields;
