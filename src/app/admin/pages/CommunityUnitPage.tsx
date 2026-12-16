import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Button, DataTableSkeleton, InlineNotification, Tag } from '@carbon/react';
import { Edit } from '@carbon/icons-react';
import { useAuth } from '../../auth/hooks/useAuth';
import { hasPlatformPermission } from '../../auth/utils/programmeAccess';
import { getUnit, setUnitActive } from '../services/facilityApi';
import { messageOf } from '../hooks/useAsync';
import { useKeyedAsync } from '../hooks/useKeyedAsync';
import AdminBackButton from '../components/AdminBackButton';
import ChangeHistory from '../components/ChangeHistory';
import UnitChangeModal, { type UnitChange } from '../components/UnitChangeModal';
import BusyButton from '../../components/BusyButton';
import '../facilities.scss';

// One Community Unit: its details, its parent facility and, for those allowed, its change history.
function CommunityUnitPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const can = (code: string) => hasPlatformPermission(user, code);

  const unit = useKeyedAsync(id, () => getUnit(id), null);
  const [notice, setNotice] = useState<string>((location.state as { notice?: string } | null)?.notice ?? '');
  const [error, setError] = useState('');
  const [changing, setChanging] = useState<UnitChange | null>(null);
  const [activating, setActivating] = useState(false);

  async function activate() {
    if (!unit.data) return;
    setActivating(true);
    setError('');
    try {
      await setUnitActive(unit.data.id, true);
      setNotice(`${unit.data.name} is active again.`);
      unit.reload();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setActivating(false);
    }
  }

  if (unit.firstLoad && unit.loading) {
    return (
      <section className="facility">
        <DataTableSkeleton columnCount={2} rowCount={5} showHeader={false} showToolbar={false} />
      </section>
    );
  }

  if (!unit.data) {
    return (
      <section className="facility">
        <AdminBackButton fallback="/platform/community-units" />
        <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load the Community Unit" subtitle={unit.error || 'It may have been removed.'} />
        <Button kind="ghost" size="sm" onClick={unit.reload}>
          Try again
        </Button>
      </section>
    );
  }

  const record = unit.data;
  const facility = record.facility;

  return (
    <section className="facility">
      <AdminBackButton fallback="/platform/community-units" />
      <div className="platform__title-row">
        <div>
          <h1 className="facility__title">
            {record.name}
            <Tag size="md" type={record.isActive ? 'green' : 'gray'}>
              {record.isActive ? 'Active' : 'Inactive'}
            </Tag>
          </h1>
          <p className="platform__hint">
            Community Unit{record.code ? ` · ${record.code}` : ''}
            {facility ? ` · under ${facility.name}` : ''}
          </p>
        </div>
        <div className="facility__buttons">
          {can('platform.community_units.update') && (
            <Button kind="tertiary" renderIcon={Edit} onClick={() => navigate(`/platform/community-units/${record.id}/edit`)}>
              Edit
            </Button>
          )}
          {can('platform.community_units.update') &&
            (record.isActive ? (
              <Button kind="danger--tertiary" onClick={() => setChanging('deactivate')}>
                Deactivate
              </Button>
            ) : (
              <BusyButton busy={activating} busyText="Activating..." kind="tertiary" onClick={activate}>
                Activate
              </BusyButton>
            ))}
          {can('platform.community_units.delete') && (
            <Button kind="danger--ghost" onClick={() => setChanging('remove')}>
              Remove
            </Button>
          )}
        </div>
      </div>

      {notice && <InlineNotification kind="success" lowContrast title={notice} onClose={() => setNotice('')} />}
      {error && <InlineNotification kind="error" lowContrast title="Couldn't change the Community Unit" subtitle={error} onClose={() => setError('')} />}

      <div className="facility__grid">
        <div className="platform-card">
          <h2>Details</h2>
          <dl className="platform-details">
            <dt>Name</dt>
            <dd>{record.name}</dd>
            <dt>CU code</dt>
            <dd>{record.code || '—'}</dd>
          </dl>
        </div>

        <div className="platform-card">
          <h2>Facility</h2>
          {facility ? (
            <dl className="platform-details">
              <dt>Facility</dt>
              <dd>
                <Link to={`/platform/facilities/${facility.id}`}>{facility.name}</Link>
                {!facility.isActive && (
                  <Tag size="sm" type="gray">
                    Inactive
                  </Tag>
                )}
              </dd>
              <dt>MFL code</dt>
              <dd>{facility.mflCode}</dd>
              <dt>Sub-county</dt>
              <dd>{facility.subCounty?.name ?? '—'}</dd>
              <dt>County</dt>
              <dd>{facility.subCounty?.county?.name ?? '—'}</dd>
            </dl>
          ) : (
            <p className="platform__muted">No facility found.</p>
          )}
        </div>

        {can('platform.audit_logs.read') && (
          <div className="platform-card">
            <h2>History</h2>
            <ChangeHistory entityType="CommunityUnit" entityId={record.id} />
          </div>
        )}
      </div>

      {changing && (
        <UnitChangeModal
          unit={record}
          change={changing}
          onClose={() => setChanging(null)}
          onDone={(message) => {
            setChanging(null);
            if (changing === 'remove') navigate('/platform/community-units', { replace: true, state: { notice: message } });
            else {
              setNotice(message);
              unit.reload();
            }
          }}
        />
      )}
    </section>
  );
}

export default CommunityUnitPage;
