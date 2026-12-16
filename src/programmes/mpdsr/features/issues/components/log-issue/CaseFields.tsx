import type { IssueType, Setting } from '../../types/issue.types';

interface CaseFieldsProps {
  setting: Setting | '';
  issueType: IssueType | '';
  onIssueTypeChange: (value: IssueType | '') => void;
  showErrors?: boolean;
}

const choices: { value: IssueType; title: string; detail: string }[] = [
  { value: 'maternal', title: 'Maternal', detail: 'The mother died' },
  { value: 'perinatal', title: 'Perinatal', detail: 'The baby died, up to 42 days old' },
  { value: 'near-miss', title: 'Near miss', detail: 'The mother survived a severe complication' },
];

// The issue type as tiles: one tap, and what each type means is shown on it.
function CaseFields({ setting, issueType, onIssueTypeChange, showErrors = false }: CaseFieldsProps) {
  const shown = choices.filter((choice) => choice.value !== 'near-miss' || setting === 'facility');
  return (
    <fieldset className="issue-type">
      <legend className="issue-type__legend">Issue type</legend>
      <div className="issue-type__tiles">
        {shown.map((choice) => (
          <label key={choice.value} className={issueType === choice.value ? 'issue-type__tile issue-type__tile--on' : 'issue-type__tile'}>
            <input
              type="radio"
              name="issueType"
              value={choice.value}
              checked={issueType === choice.value}
              onChange={() => onIssueTypeChange(choice.value)}
            />
            <span className="issue-type__title">{choice.title}</span>
            <span className="issue-type__detail">{choice.detail}</span>
          </label>
        ))}
      </div>
      {setting !== 'facility' && <span className="field-hint">Near miss is only available when the setting is facility.</span>}
      {showErrors && issueType === '' && <span className="issue-type__error">Choose the issue type</span>}
    </fieldset>
  );
}

export default CaseFields;
