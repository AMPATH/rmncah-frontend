import { Select, SelectItem, TextArea } from '@carbon/react';
import type { FormEvent } from 'react';
import type { Level } from '../../../issues/types/issue.types';
import type { EscalationAction } from '../../types/action.types';
import { levelLabels, moveTargets } from '../../../recommendations/utils/levels';
import BusyButton from '../../../../../../app/components/BusyButton';

interface EscalateFormProps {
  currentLevel: Level | '';
  issueType?: string;
  action: EscalationAction | '';
  targetLevel: Level | '';
  targetPersonId: string;
  reason: string;
  people: { id: string; label: string }[];
  // Shown while the people at the chosen level load.
  loadingPeople?: boolean;
  blockedBecause: string;
  busy: boolean;
  onActionChange: (value: EscalationAction | '') => void;
  onTargetLevelChange: (value: Level | '') => void;
  onTargetPersonChange: (value: string) => void;
  onReasonChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

function EscalateForm({
  currentLevel,
  issueType,
  action,
  targetLevel,
  targetPersonId,
  reason,
  people,
  loadingPeople = false,
  blockedBecause,
  busy,
  onActionChange,
  onTargetLevelChange,
  onTargetPersonChange,
  onReasonChange,
  onSubmit,
}: EscalateFormProps) {
  const disabled = blockedBecause !== '';
  const canEscalate = moveTargets(currentLevel, 'escalate', issueType).length > 0;
  const canDeEscalate = moveTargets(currentLevel, 'de-escalate', issueType).length > 0;
  const targets = moveTargets(currentLevel, action, issueType);

  return (
    <form className="form-card form-stack" onSubmit={onSubmit}>
      <h2 className="form-section-title">Escalate or de-escalate</h2>

      <Select
        id="escalationAction"
        labelText="Action"
        value={action}
        disabled={disabled}
        onChange={(event) => onActionChange(event.target.value as EscalationAction | '')}
        required
      >
        <SelectItem value="" text="Select action" />
        <SelectItem value="escalate" text="Escalate (move up)" disabled={!canEscalate} />
        <SelectItem value="de-escalate" text="De-escalate (move down)" disabled={!canDeEscalate} />
      </Select>

      <Select
        id="targetLevel"
        labelText="Target level"
        value={targetLevel}
        disabled={disabled || action === ''}
        onChange={(event) => onTargetLevelChange(event.target.value as Level | '')}
        helperText={
          action === ''
            ? 'Choose escalate or de-escalate first'
            : `Now at ${currentLevel ? levelLabels[currentLevel] : 'no level'}. ${action === 'escalate' ? 'Only higher' : 'Only lower'} levels are shown.`
        }
        required
      >
        <SelectItem value="" text="Select level" />
        {targets.map((level) => (
          <SelectItem key={level} value={level} text={levelLabels[level]} />
        ))}
      </Select>

      <Select
        id="targetPerson"
        labelText="Target person"
        value={targetPersonId}
        disabled={disabled || targetLevel === ''}
        onChange={(event) => onTargetPersonChange(event.target.value)}
        helperText={
          targetLevel === ''
            ? 'Choose a level first'
            : loadingPeople
              ? 'Loading people…'
              : people.length === 0
                ? 'No users at this level'
                : undefined
        }
        required
      >
        <SelectItem value="" text="Select person" />
        {people.map((person) => (
          <SelectItem key={person.id} value={person.id} text={person.label} />
        ))}
      </Select>

      <TextArea
        id="escalationReason"
        labelText="Reason"
        rows={3}
        value={reason}
        disabled={disabled}
        onChange={(event) => onReasonChange(event.target.value)}
        required
      />

      <div className="form-actions">
        <BusyButton busy={busy} busyText="Saving…" type="submit" disabled={disabled || busy}>
          Move
        </BusyButton>
      </div>
      {blockedBecause && <p className="field-hint">{blockedBecause}</p>}
    </form>
  );
}

export default EscalateForm;