import type { ReactNode } from 'react';
import { DatePicker, DatePickerInput } from '@carbon/react';
import { toIsoDate } from '../../utils/dates';

// The browser's own check for a typed date. Every MPDSR date is yyyy-mm-dd.
export const DATE_PATTERN = '\\d{4}-\\d{2}-\\d{2}';

interface DateFieldProps {
  id: string;
  label: ReactNode;
  // yyyy-mm-dd, or '' when empty.
  value: string;
  onChange?: (value: string) => void;
  minDate?: string;
  maxDate?: string;
  invalid?: boolean;
  invalidText?: string;
  disabled?: boolean;
  readOnly?: boolean;
}

// One date picker for every MPDSR form, so the format and its check are set in one place.
function DateField({ id, label, value, onChange, minDate, maxDate, invalid, invalidText, disabled, readOnly }: DateFieldProps) {
  return (
    <DatePicker
      datePickerType="single"
      dateFormat="Y-m-d"
      minDate={minDate || undefined}
      maxDate={maxDate || undefined}
      value={value}
      readOnly={readOnly}
      onChange={(dates) => onChange?.(toIsoDate(dates[0]))}
    >
      <DatePickerInput
        id={id}
        labelText={label}
        placeholder="yyyy-mm-dd"
        pattern={DATE_PATTERN}
        disabled={disabled}
        invalid={invalid}
        invalidText={invalidText}
      />
    </DatePicker>
  );
}

export default DateField;
