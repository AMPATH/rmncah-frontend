import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  Button,
  DataTableSkeleton,
  InlineNotification,
  OverflowMenu,
  OverflowMenuItem,
  Search,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
} from '@carbon/react';
import { Add } from '@carbon/icons-react';
import PageNav from '../../components/PageNav';
import { useAuth } from '../../auth/hooks/useAuth';
import { hasPlatformPermission } from '../../auth/utils/programmeAccess';
import {
  listActiveFacilitiesIn,
  listUnitPage,
  noUnitFilters,
  setUnitActive,
  type CommunityUnit,
  type StatusFilter,
  type UnitFilters,
} from '../services/facilityApi';
import { listCounties, listSubCounties } from '../services/platformApi';
import { messageOf, useAsync } from '../hooks/useAsync';
import { useDebounced, useKeyedAsync } from '../hooks/useKeyedAsync';
import FacilityTabs from '../components/FacilityTabs';
import UnitChangeModal, { type UnitChange } from '../components/UnitChangeModal';
import '../facilities.scss';

const PAGE_SIZE = 20;

const statusChoices: { value: StatusFilter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'all', label: 'All' },
];

// Every Community Unit with its parent facility, searched and filtered on the server.
function CommunityUnitsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const can = (code: string) => hasPlatformPermission(user, code);

  const [notice, setNotice] = useState<string>((location.state as { notice?: string } | null)?.notice ?? '');
  const [actionError, setActionError] = useState('');
  const [filters, setFilters] = useState<UnitFilters>(noUnitFilters);
  const [page, setPage] = useState(1);
  const [changing, setChanging] = useState<{ unit: CommunityUnit; change: UnitChange } | null>(null);
  const search = useDebounced(filters.search);
  const query = { ...filters, search };

  const counties = useAsync(listCounties, []);
  const subCounties = useKeyedAsync(filters.countyId, () => (filters.countyId ? listSubCounties(filters.countyId) : Promise.resolve([])), []);
  const facilities = useKeyedAsync(filters.subCountyId, () => (filters.subCountyId ? listActiveFacilitiesIn(filters.subCountyId) : Promise.resolve([])), []);
  const list = useKeyedAsync(JSON.stringify({ query, page }), () => listUnitPage(query, page, PAGE_SIZE), { items: [], total: 0 });
  const pageCount = Math.max(1, Math.ceil(list.data.total / PAGE_SIZE));

  const set = (changes: Partial<UnitFilters>) => {
    setFilters((current) => ({ ...current, ...changes }));
    setPage(1);
  };

  async function activate(unit: CommunityUnit) {
    setActionError('');
    try {
      await setUnitActive(unit.id, true);
      setNotice(`${unit.name} is active again.`);
      list.reload();
    } catch (err) {
      setActionError(messageOf(err));
    }
  }

  return (
    <section className="facilities">
      <div className="platform__title-row">
        <div>
          <h2>Facility management</h2>
          <p className="platform__hint">Health facilities and their Community Units, across all counties.</p>
        </div>
        {can('platform.community_units.create') && (
          <Button renderIcon={Add} onClick={() => navigate('/platform/community-units/new')}>
            Add Community Unit
          </Button>
        )}
      </div>

      {notice && <InlineNotification kind="success" lowContrast title={notice} onClose={() => setNotice('')} />}
      {actionError && (
        <InlineNotification kind="error" lowContrast title="Couldn't change the Community Unit" subtitle={actionError} onClose={() => setActionError('')} />
      )}

      <div className="facilities__box">
        <FacilityTabs />

        <div className="facilities__status" role="group" aria-label="Status">
          {statusChoices.map((choice) => (
            <button
              key={choice.value}
              type="button"
              className={filters.status === choice.value ? 'facilities__chip facilities__chip--on' : 'facilities__chip'}
              aria-pressed={filters.status === choice.value}
              onClick={() => set({ status: choice.value })}
            >
              {choice.label}
            </button>
          ))}
        </div>

        <div className="facilities__filters facilities__filters--units">
          <Search size="md" labelText="Search" placeholder="Name or CU code" value={filters.search} onChange={(event) => set({ search: event.target.value })} />
          <Select
            id="unit-county"
            labelText="County"
            hideLabel
            value={filters.countyId}
            onChange={(event) => set({ countyId: event.target.value, subCountyId: '', facilityId: '' })}
          >
            <SelectItem value="" text="All counties" />
            {counties.data.map((county) => (
              <SelectItem key={county.id} value={county.id} text={county.name} />
            ))}
          </Select>
          <Select
            id="unit-sub-county"
            labelText="Sub-county"
            hideLabel
            value={filters.subCountyId}
            disabled={!filters.countyId}
            onChange={(event) => set({ subCountyId: event.target.value, facilityId: '' })}
          >
            <SelectItem value="" text="All sub-counties" />
            {subCounties.data.map((subCounty) => (
              <SelectItem key={subCounty.id} value={subCounty.id} text={subCounty.name} />
            ))}
          </Select>
          <Select
            id="unit-facility"
            labelText="Facility"
            hideLabel
            value={filters.facilityId}
            disabled={!filters.subCountyId}
            onChange={(event) => set({ facilityId: event.target.value })}
          >
            <SelectItem value="" text="All facilities" />
            {facilities.data.map((facility) => (
              <SelectItem key={facility.id} value={facility.id} text={`${facility.name} (${facility.mflCode})`} />
            ))}
          </Select>
        </div>

        {list.error && (
          <div className="facilities__error">
            <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load Community Units" subtitle={list.error} />
            <Button kind="ghost" size="sm" onClick={list.reload}>
              Try again
            </Button>
          </div>
        )}

        {list.firstLoad ? (
          <DataTableSkeleton columnCount={6} rowCount={8} showHeader={false} showToolbar={false} />
        ) : (
          <>
            <TableContainer>
              <Table aria-label="Community Units" aria-busy={list.loading}>
                <TableHead>
                  <TableRow>
                    <TableHeader>Community Unit</TableHeader>
                    <TableHeader>CU code</TableHeader>
                    <TableHeader>Facility</TableHeader>
                    <TableHeader>Sub-county</TableHeader>
                    <TableHeader>Status</TableHeader>
                    <TableHeader>
                      <span className="cds--visually-hidden">Actions</span>
                    </TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {list.data.items.length === 0 && !list.error && (
                    <TableRow>
                      <TableCell colSpan={6}>No Community Units match these filters.</TableCell>
                    </TableRow>
                  )}
                  {list.data.items.map((unit) => {
                    const facility = unit.facility;
                    return (
                      <TableRow key={unit.id}>
                        <TableCell>
                          <Link className="facilities__name" to={`/platform/community-units/${unit.id}`}>
                            {unit.name}
                          </Link>
                        </TableCell>
                        <TableCell>{unit.code || '—'}</TableCell>
                        <TableCell>
                          {facility ? (
                            <>
                              <Link className="facilities__link" to={`/platform/facilities/${facility.id}`}>
                                {facility.name}
                              </Link>
                              <span className="facilities__sub">MFL {facility.mflCode}</span>
                            </>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                        <TableCell>
                          {facility?.subCounty?.name ?? '—'}
                          {facility?.subCounty?.county?.name && <span className="facilities__sub">{facility.subCounty.county.name}</span>}
                        </TableCell>
                        <TableCell>
                          <Tag size="sm" type={unit.isActive ? 'green' : 'gray'}>
                            {unit.isActive ? 'Active' : 'Inactive'}
                          </Tag>
                        </TableCell>
                        <TableCell className="facilities__actions">
                          <OverflowMenu size="sm" flipped aria-label={`Actions for ${unit.name}`} iconDescription={`Actions for ${unit.name}`}>
                            <OverflowMenuItem itemText="View" onClick={() => navigate(`/platform/community-units/${unit.id}`)} />
                            {can('platform.community_units.update') && (
                              <OverflowMenuItem itemText="Edit" onClick={() => navigate(`/platform/community-units/${unit.id}/edit`)} />
                            )}
                            {can('platform.community_units.update') &&
                              (unit.isActive ? (
                                <OverflowMenuItem itemText="Deactivate" hasDivider onClick={() => setChanging({ unit, change: 'deactivate' })} />
                              ) : (
                                <OverflowMenuItem itemText="Activate" hasDivider onClick={() => activate(unit)} />
                              ))}
                            {can('platform.community_units.delete') && (
                              <OverflowMenuItem itemText="Remove" isDelete onClick={() => setChanging({ unit, change: 'remove' })} />
                            )}
                          </OverflowMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
            <p className="platform__count facilities__count">
              {list.data.total} Community {list.data.total === 1 ? 'Unit' : 'Units'}
            </p>
            <PageNav page={page} pageCount={pageCount} onChange={setPage} />
          </>
        )}
      </div>

      {changing && (
        <UnitChangeModal
          unit={changing.unit}
          change={changing.change}
          onClose={() => setChanging(null)}
          onDone={(message) => {
            setNotice(message);
            setChanging(null);
            list.reload();
          }}
        />
      )}
    </section>
  );
}

export default CommunityUnitsPage;
