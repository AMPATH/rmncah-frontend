import InfoList from '../../../../components/shared/InfoList';
import BusyButton from '../../../../../../app/components/BusyButton';

interface AcceptancePanelProps {
  assignedTo: string;
  deadline: string;
  blockedBecause: string;
  busy: boolean;
  onAccept: () => void;
}

function AcceptancePanel({ assignedTo, deadline, blockedBecause, busy, onAccept }: AcceptancePanelProps) {
  return (
    <section className="form-card form-stack">
      <h2 className="form-section-title">Assignment and acceptance</h2>

      <InfoList
        items={[
          { label: 'Assigned to', value: assignedTo },
          { label: 'Acceptance needed', value: 'Yes, for sub-county or county, or after a move' },
          { label: 'Deadline (escalation matrix)', value: deadline },
          { label: 'Reminders sent', value: 'Daily until accepted' },
        ]}
      />

      <div>
        <BusyButton busy={busy} busyText="Saving…" onClick={onAccept} disabled={blockedBecause !== '' || busy}>
          Accept
        </BusyButton>
      </div>
      {blockedBecause && <p className="field-hint">{blockedBecause}</p>}
    </section>
  );
}

export default AcceptancePanel;
