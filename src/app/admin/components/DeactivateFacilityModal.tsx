import { useState } from 'react';
import { InlineLoading, InlineNotification, Modal } from '@carbon/react';
import { deactivateFacility, getDeactivationImpact, type Facility } from '../services/facilityApi';
import { messageOf } from '../hooks/useAsync';
import { useKeyedAsync } from '../hooks/useKeyedAsync';

interface Props {
  facility: Facility;
  onClose: () => void;
  onDone: () => void;
}

// Asks before deactivating, saying first how many active Community Units the facility has.
// The backend needs that confirmation when there are any; the units themselves stay as they are.
function DeactivateFacilityModal({ facility, onClose, onDone }: Props) {
  const impact = useKeyedAsync(facility.id, () => getDeactivationImpact(facility.id), null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const units = impact.data?.activeCommunityUnits ?? 0;

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await deactivateFacility(facility.id, impact.data?.requiresConfirmation ?? false);
      onDone();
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
      modalHeading={`Deactivate ${facility.name}?`}
      primaryButtonText={busy ? 'Deactivating...' : 'Deactivate'}
      secondaryButtonText="Cancel"
      primaryButtonDisabled={busy || impact.loading || Boolean(impact.error)}
      onRequestSubmit={confirm}
      onRequestClose={onClose}
    >
      {impact.loading ? (
        <InlineLoading description="Checking its Community Units..." />
      ) : impact.error ? (
        <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't check the facility" subtitle={impact.error} />
      ) : (
        <>
          <p>It won't be offered when giving people a role. Its records are kept, and it can be activated again.</p>
          <p className="deactivate-facility__units">
            {units === 0
              ? 'It has no active Community Units.'
              : `It has ${units} active Community ${units === 1 ? 'Unit' : 'Units'}. ${units === 1 ? 'It stays' : 'They stay'} as ${units === 1 ? 'it is' : 'they are'}; deactivate ${units === 1 ? 'it' : 'them'} separately if needed.`}
          </p>
        </>
      )}
      {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't deactivate it" subtitle={error} />}
    </Modal>
  );
}

export default DeactivateFacilityModal;
