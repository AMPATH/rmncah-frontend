import { useState } from 'react';
import { InlineNotification, Modal } from '@carbon/react';
import { removeUnit, setUnitActive, type CommunityUnit } from '../services/facilityApi';
import { messageOf } from '../hooks/useAsync';

export type UnitChange = 'deactivate' | 'remove';

interface Props {
  unit: CommunityUnit;
  change: UnitChange;
  onClose: () => void;
  onDone: (notice: string) => void;
}

const wording: Record<UnitChange, { heading: string; button: string; busy: string; body: string; done: string }> = {
  deactivate: {
    heading: 'Deactivate',
    button: 'Deactivate',
    busy: 'Deactivating...',
    body: "It won't be offered when giving people a role. Its records are kept, and it can be activated again.",
    done: 'is now inactive.',
  },
  remove: {
    heading: 'Remove',
    button: 'Remove',
    busy: 'Removing...',
    body: 'It disappears from every list. Its records are kept in the database, but it cannot be brought back from here.',
    done: 'was removed.',
  },
};

// Asks before deactivating or removing a Community Unit.
function UnitChangeModal({ unit, change, onClose, onDone }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const words = wording[change];

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      if (change === 'remove') await removeUnit(unit.id);
      else await setUnitActive(unit.id, false);
      onDone(`${unit.name} ${words.done}`);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      danger
      size="sm"
      modalHeading={`${words.heading} ${unit.name}?`}
      primaryButtonText={busy ? words.busy : words.button}
      secondaryButtonText="Cancel"
      primaryButtonDisabled={busy}
      onRequestSubmit={confirm}
      onRequestClose={onClose}
    >
      <p>{words.body}</p>
      {error && <InlineNotification kind="error" lowContrast hideCloseButton title={`Couldn't ${change} it`} subtitle={error} />}
    </Modal>
  );
}

export default UnitChangeModal;
