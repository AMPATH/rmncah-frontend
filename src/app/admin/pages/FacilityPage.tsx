import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import {
  Button,
  DataTableSkeleton,
  InlineNotification,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
} from '@carbon/react';
import { Add, Edit } from '@carbon/icons-react';
import { useAuth } from '../../auth/hooks/useAuth';
import { hasPlatformPermission } from '../../auth/utils/programmeAccess';
import { activateFacility, getFacility, listUnitsOf, placeOf } from '../services/facilityApi';
import { messageOf } from '../hooks/useAsync';
import { useKeyedAsync } from '../hooks/useKeyedAsync';
import AdminBackButton from '../components/AdminBackButton';
import ChangeHistory from '../components/ChangeHistory';
import DeactivateFacilityModal from '../components/DeactivateFacilityModal';
import BusyButton from '../../components/BusyButton';
import '../facilities.scss';

// One facility: its details, its Community Units and, for those allowed, its change history.
function FacilityPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const can = (code: string) => hasPlatformPermission(user, code);

  const facility = useKeyedAsync(id, () => getFacility(id), null);
  const units = useKeyedAsync(id, () => listUnitsOf(id), { items: [], total: 0 });
  const [notice, setNotice] = useState<string>((location.state as { notice?: string } | null)?.notice ?? '');
  const [error, setError] = useState('');
  const [deactivating, setDeactivating] = useState(false);
  const [activating, setActivating] = useState(false);

  async function activate() {
    if (!facility.data) return;
    setActivating(true);
    setError('');
    try {
      await activateFacility(facility.data.id);
      setNotice(`${facility.data.name} is active again.`);
      facility.reload();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setActivating(false);
    }
  }

  if (facility.firstLoad && facility.loading) {
    return (
      <section className="facility">
        <DataTableSkeleton columnCount={2} rowCount={6} showHeader={false} showToolbar={false} />
      </section>
    );
  }

  if (!facility.data) {
    return (
      <section className="facility">
        <AdminBackButton fallback="/platform/facilities" />
        <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load the facility" subtitle={facility.error || 'It may have been removed.'} />
        <Button kind="ghost" size="sm" onClick={facility.reload}>
          Try again
        </Button>
      </section>
    );
  }

  const record = facility.data;
  const place = placeOf(record);

  return (
    <section className="facility">
      <AdminBackButton fallback="/platform/facilities" />
      <div className="platform__title-row">
        <div>
          <h2 className="facility__title">
            {record.name}
            <Tag size="md" type={record.isActive ? 'green' : 'gray'}>
              {record.isActive ? 'Active' : 'Inactive'}
            </Tag>
          </h2>
          <p className="platform__hint">
            MFL {record.mflCode} · {place.subCounty}
            {place.county ? `, ${place.county}` : ''}
          </p>
        </div>
        <div className="facility__buttons">
          {can('platform.facilities.update') && (
            <Button kind="tertiary" renderIcon={Edit} onClick={() => navigate(`/platform/facilities/${record.id}/edit`)}>
              Edit
            </Button>
          )}
          {record.isActive && can('platform.facilities.deactivate') && (
            <Button kind="danger--tertiary" onClick={() => setDeactivating(true)}>
              Deactivate
            </Button>
          )}
          {!record.isActive && can('platform.facilities.activate') && (
            <BusyButton busy={activating} busyText="Activating..." kind="tertiary" onClick={activate}>
              Activate
            </BusyButton>
          )}
        </div>
      </div>

      {notice && <InlineNotification kind="success" lowContrast title={notice} onClose={() => setNotice('')} />}
      {error && <InlineNotification kind="error" lowContrast title="Couldn't change the facility" subtitle={error} onClose={() => setError('')} />}

      <div className="facility__grid">
        <div className="platform-card">
          <h3>Details</h3>
          <dl className="platform-details">
            <dt>County</dt>
            <dd>{place.county || '—'}</dd>
            <dt>Sub-county</dt>
            <dd>{place.subCounty}</dd>
            <dt>Level</dt>
            <dd>{record.level}</dd>
            <dt>Type</dt>
            <dd>{record.type ?? '—'}</dd>
            <dt>Ownership</dt>
            <dd>{record.ownership ?? '—'}</dd>
          </dl>
        </div>

        {can('platform.audit_logs.read') && (
          <div className="platform-card">
            <h3>History</h3>
            <ChangeHistory entityType="Facility" entityId={record.id} />
          </div>
        )}
      </div>

      <div className="platform-card">
        <div className="facility__units-head">
          <h3>Community Units{units.firstLoad ? '' : ` (${units.data.total})`}</h3>
          {record.isActive && can('platform.community_units.create') && (
            <Button kind="ghost" size="sm" renderIcon={Add} onClick={() => navigate(`/platform/community-units/new?facilityId=${record.id}`)}>
              Add Community Unit
            </Button>
          )}
        </div>
        {units.error ? (
          <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load its Community Units" subtitle={units.error} />
        ) : units.firstLoad ? (
          <DataTableSkeleton columnCount={3} rowCount={3} showHeader={false} showToolbar={false} />
        ) : units.data.items.length === 0 ? (
          <p className="platform__muted">No Community Units are registered under this facility.</p>
        ) : (
          <TableContainer>
            <Table aria-label="Community Units" size="md">
              <TableHead>
                <TableRow>
                  <TableHeader>Community Unit</TableHeader>
                  <TableHeader>Code</TableHeader>
                  <TableHeader>Status</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {units.data.items.map((unit) => (
                  <TableRow key={unit.id}>
                    <TableCell>
                      {can('platform.community_units.read') ? (
                        <Link className="facilities__link" to={`/platform/community-units/${unit.id}`}>
                          {unit.name}
                        </Link>
                      ) : (
                        unit.name
                      )}
                    </TableCell>
                    <TableCell>{unit.code ?? '—'}</TableCell>
                    <TableCell>
                      <Tag size="sm" type={unit.isActive ? 'green' : 'gray'}>
                        {unit.isActive ? 'Active' : 'Inactive'}
                      </Tag>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        {units.data.total > units.data.items.length && (
          <p className="platform__muted">Showing the first {units.data.items.length}.</p>
        )}
      </div>

      {deactivating && (
        <DeactivateFacilityModal
          facility={record}
          onClose={() => setDeactivating(false)}
          onDone={() => {
            setDeactivating(false);
            setNotice(`${record.name} is now inactive.`);
            facility.reload();
          }}
        />
      )}
    </section>
  );
}

export default FacilityPage;
