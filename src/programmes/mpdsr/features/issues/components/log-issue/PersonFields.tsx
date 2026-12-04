import { Select, SelectItem, TextInput } from '@carbon/react';
import AutoLabel from '../../../../components/shared/AutoLabel';
import DateField from '../../../../components/shared/DateField';
import type { IssueType } from '../../types/issue.types';

interface PersonFieldsProps {
  issueType: IssueType | '';
  dateOfBirth: string;
  age: string;
  gender: string;
  today: string;
  earliestDateOfBirth: string;
  showErrors: boolean;
  onDateOfBirthChange: (value: string) => void;
  onGenderChange: (value: string) => void;
}

function PersonFields({
  issueType,
  dateOfBirth,
  age,
  gender,
  today,
  earliestDateOfBirth,
  showErrors,
  onDateOfBirthChange,
  onGenderChange,
}: PersonFieldsProps) {
  return (
    <div className="form-row">
      <DateField
        id="dateOfBirth"
        label="Date of birth"
        minDate={earliestDateOfBirth}
        maxDate={today}
        value={dateOfBirth}
        onChange={onDateOfBirthChange}
        invalid={showErrors && dateOfBirth === ''}
        invalidText="Enter the date of birth"
      />

      <TextInput id="age" labelText={<AutoLabel text="Age" />} value={age} readOnly />

      {issueType === 'perinatal' ? (
        <Select
          id="gender"
          labelText="Gender"
          value={gender}
          onChange={(event) => onGenderChange(event.target.value)}
          required
        >
          <SelectItem value="" text="Select gender" />
          <SelectItem value="female" text="Female" />
          <SelectItem value="male" text="Male" />
        </Select>
      ) : (
        <TextInput
          id="gender"
          labelText="Gender"
          value={issueType === '' ? '' : 'Female'}
          readOnly
        />
      )}
    </div>
  );
}

export default PersonFields;
