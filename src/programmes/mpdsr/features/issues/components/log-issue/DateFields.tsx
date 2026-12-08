import AutoLabel from '../../../../components/shared/AutoLabel';
import DateField from '../../../../components/shared/DateField';

interface DateFieldsProps {
  isDeath: boolean;
  dateOfBirth: string;
  dateOfDeath: string;
  dateOfNotification: string;
  today: string;
  showErrors: boolean;
  onDateOfDeathChange: (value: string) => void;
  onDateOfNotificationChange: (value: string) => void;
}


function DateFields({
  isDeath,
  dateOfBirth,
  dateOfDeath,
  dateOfNotification,
  today,
  showErrors,
  onDateOfDeathChange,
  onDateOfNotificationChange,
}: DateFieldsProps) {
  return (
    <div className="form-row">
      {isDeath && (
        <DateField
          id="dateOfDeath"
          label="Date of death"
          minDate={dateOfBirth}
          maxDate={today}
          value={dateOfDeath}
          onChange={onDateOfDeathChange}
          invalid={showErrors && dateOfDeath === ''}
          invalidText="Enter the date of death"
        />
      )}

      <DateField
        id="dateOfNotification"
        label="Date of notification"
        minDate={dateOfDeath}
        maxDate={today}
        value={dateOfNotification}
        onChange={onDateOfNotificationChange}
        invalid={showErrors && dateOfNotification === ''}
        invalidText="Enter the date of notification"
      />

      {isDeath && (
        <DateField id="dateOfAudit" label={<AutoLabel text="Date of audit" />} value={today} readOnly />
      )}
    </div>
  );
}

export default DateFields;
