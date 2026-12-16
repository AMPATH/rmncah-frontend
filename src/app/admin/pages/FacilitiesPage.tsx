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
  activateFacility,
  facilityLevels,
  facilityOwnerships,
  listFacilityPage,
  noFacilityFilters,
  placeOf,
  type Facility,
  type FacilityFilters,
  type StatusFilter,
} from '../services/facilityApi';
import { listCounties, listSubCounties } from '../services/platformApi';
import { messageOf, useAsync } from '../hooks/useAsync';
import { useDebounced, useKeyedAsync } from '../hooks/useKeyedAsync';
import FacilityTabs from '../components/FacilityTabs';
import DeactivateFacilityModal from '../components/DeactivateFacilityModal';
import '../facilities.scss';

// Rows on each page.
const PAGE_SIZE = 20;

const statusChoices: { value: StatusFilter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'all', label: 'All' },
];

// Every registered facility, searched and filtered on the server, a page at a time.
function FacilitiesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const can = (code: string) => hasPlatformPermission(user, code);

  const [notice, setNotice] = useState<string>((location.state as { notice?: string } | null)?.notice ?? '');
  const [actionError, setActionError] = useState('');
  const [filters, setFilters] = useState<FacilityFilters>(noFacilityFilters);
  const [page, setPage] = useState(1);
  const [deactivating, setDeactivating] = useState<Facility | null>(null);
  const search = useDebounced(filters.search);
  const query = { ...filters, search };

  const counties = useAsync(listCounties, []);
  const subCounties = useKeyedAsync(filters.countyId, () => (filters.countyId ? listSubCounties(filters.countyId) : Promise.resolve([])), []);
  const list = useKeyedAsync(JSON.stringify({ query, page }), () => listFacilityPage(query, page, PAGE_SIZE), { items: [], total: 0 });
  const pageCount = Math.max(1, Math.ceil(list.data.total / PAGE_SIZE));

  // A new filter starts again from the first page.
  const set = (changes: Partial<FacilityFilters>) => {
    setFilters((current) => ({ ...current, ...changes }));
    setPage(1);
  };

  async function activate(facility: Facility) {
    setActionError('');
    try {
      await activateFacility(facility.id);
      setNotice(`${facility.name} is active again.`);
      list.reload();
    } catch (err) {
      setActionError(messageOf(err));
    }
  }

  return (
    <section className="facilities">
      <div className="platform__title-row">
        <div>
          <h1>Facility management</h1>
          <p className="platform__hint">Health facilities and their Community Units, across all counties.</p>
        </div>
        {can('platform.facilities.create') && (
          <Button renderIcon={Add} onClick={() => navigate('/platform/facilities/new')}>
            Add facility
          </Button>
        )}
      </div>

      {notice && <InlineNotification kind="success" lowContrast title={notice} onClose={() => setNotice('')} />}
      {actionError && (
        <InlineNotification kind="error" lowContrast title="Couldn't change the facility" subtitle={actionError} onClose={() => setActionError('')} />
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

        <div className="facilities__filters">
          <Search
            size="md"
            labelText="Search"
            placeholder="Name or MFL code"
            value={filters.search}
            onChange={(event) => set({ search: event.target.value })}
          />
          <Select id="facility-county" labelText="County" hideLabel value={filters.countyId} onChange={(event) => set({ countyId: event.target.value, subCountyId: '' })}>
            <SelectItem value="" text="All counties" />
            {counties.data.map((county) => (
              <SelectItem key={county.id} value={county.id} text={county.name} />
            ))}
          </Select>
          <Select
            id="facility-sub-county"
            labelText="Sub-county"
            hideLabel
            value={filters.subCountyId}
            disabled={!filters.countyId}
            onChange={(event) => set({ subCountyId: event.target.value })}
          >
            <SelectItem value="" text="All sub-counties" />
            {subCounties.data.map((subCounty) => (
              <SelectItem key={subCounty.id} value={subCounty.id} text={subCounty.name} />
            ))}
          </Select>
          <Select id="facility-level" labelText="Level" hideLabel value={filters.level} onChange={(event) => set({ level: event.target.value })}>
            <SelectItem value="" text="All levels" />
            {facilityLevels.map((level) => (
              <SelectItem key={level} value={level} text={level} />
            ))}
          </Select>
          <Select id="facility-ownership" labelText="Ownership" hideLabel value={filters.ownership} onChange={(event) => set({ ownership: event.target.value })}>
            <SelectItem value="" text="All ownership" />
            {facilityOwnerships.map((ownership) => (
              <SelectItem key={ownership} value={ownership} text={ownership} />
            ))}
          </Select>
        </div>

        {list.error && (
          <div className="facilities__error">
            <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load facilities" subtitle={list.error} />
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
              <Table aria-label="Facilities" aria-busy={list.loading}>
                <TableHead>
                  <TableRow>
                    <TableHeader>Facility</TableHeader>
                    <TableHeader>MFL code</TableHeader>
                    <TableHeader>Sub-county</TableHeader>
                    <TableHeader>Level</TableHeader>
                    <TableHeader>Ownership</TableHeader>
                    <TableHeader>Status</TableHeader>
                    <TableHeader>
                      <span className="cds--visually-hidden">Actions</span>
                    </TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {list.data.items.length === 0 && !list.error && (
                    <TableRow>
                      <TableCell colSpan={7}>No facilities match these filters.</TableCell>
                    </TableRow>
                  )}
                  {list.data.items.map((facility) => {
                    const place = placeOf(facility);
                    return (
                      <TableRow key={facility.id}>
                        <TableCell>
                          <Link className="facilities__name" to={`/platform/facilities/${facility.id}`}>
                            {facility.name}
                          </Link>
                          {facility.type && <span className="facilities__sub">{facility.type}</span>}
                        </TableCell>
                        <TableCell>{facility.mflCode}</TableCell>
                        <TableCell>
                          {place.subCounty}
                          {place.county && <span className="facilities__sub">{place.county}</span>}
                        </TableCell>
                        <TableCell>{facility.level}</TableCell>
                        <TableCell>{facility.ownership ?? '—'}</TableCell>
                        <TableCell>
                          <Tag size="sm" type={facility.isActive ? 'green' : 'gray'}>
                            {facility.isActive ? 'Active' : 'Inactive'}
                          </Tag>
                        </TableCell>
                        <TableCell className="facilities__actions">
                          <OverflowMenu size="sm" flipped aria-label={`Actions for ${facility.name}`} iconDescription={`Actions for ${facility.name}`}>
                            <OverflowMenuItem itemText="View" onClick={() => navigate(`/platform/facilities/${facility.id}`)} />
                            {can('platform.facilities.update') && (
                              <OverflowMenuItem itemText="Edit" onClick={() => navigate(`/platform/facilities/${facility.id}/edit`)} />
                            )}
                            {facility.isActive && can('platform.facilities.deactivate') && (
                              <OverflowMenuItem itemText="Deactivate" isDelete hasDivider onClick={() => setDeactivating(facility)} />
                            )}
                            {!facility.isActive && can('platform.facilities.activate') && (
                              <OverflowMenuItem itemText="Activate" hasDivider onClick={() => activate(facility)} />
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
              {list.data.total} {list.data.total === 1 ? 'facility' : 'facilities'}
            </p>
            <PageNav page={page} pageCount={pageCount} onChange={setPage} />
          </>
        )}
      </div>

      {deactivating && (
        <DeactivateFacilityModal
          facility={deactivating}
          onClose={() => setDeactivating(null)}
          onDone={() => {
            setNotice(`${deactivating.name} is now inactive.`);
            setDeactivating(null);
            list.reload();
          }}
        />
      )}
    </section>
  );
}

export default FacilitiesPage;
