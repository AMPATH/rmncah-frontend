import { Select, SelectItem } from '@carbon/react';
import { birthOutcomeLabels, type BirthOutcome } from '../../types/nearMiss.types';

interface BirthOutcomeFieldProps {
  birthOutcome: BirthOutcome | '';
  showErrors: boolean;
  onChange: (value: BirthOutcome | '') => void;
}

// Perinatal deaths only: was the baby born alive or not.
function BirthOutcomeField({ birthOutcome, showErrors, onChange }: BirthOutcomeFieldProps) {
  return (
    <div className="form-block">
      <Select
        id="birthOutcome"
        labelText="Birth outcome"
        value={birthOutcome}
        invalid={showErrors && birthOutcome === ''}
        invalidText="Select the birth outcome"
        onChange={(event) => onChange(event.target.value as BirthOutcome | '')}
        required
      >
        <SelectItem value="" text="Select outcome" />
        {(Object.keys(birthOutcomeLabels) as BirthOutcome[]).map((value) => (
          <SelectItem key={value} value={value} text={birthOutcomeLabels[value]} />
        ))}
      </Select>
    </div>
  );
}

export default BirthOutcomeField;
