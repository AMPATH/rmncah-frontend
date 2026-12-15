import { NavLink } from 'react-router';
import { useAuth } from '../../auth/hooks/useAuth';
import { hasPlatformPermission } from '../../auth/utils/programmeAccess';

// The tabs across Facility management. Each is its own page, so it has its own address.
// A tab shows only to someone with the permission it needs.
const facilityTabs: { to: string; label: string; permission: string }[] = [
  { to: '/platform/facilities', label: 'Facilities', permission: 'platform.facilities.read' },
  { to: '/platform/community-units', label: 'Community Units', permission: 'platform.community_units.read' },
  { to: '/platform/facilities/import', label: 'Bulk import', permission: 'platform.facilities.import' },
];

function FacilityTabs() {
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const tabs = facilityTabs.filter((tab) => hasPlatformPermission(user, tab.permission));

  return (
    <nav className="facility-tabs" aria-label="Facility management">
      {tabs.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end className="facility-tabs__tab">
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default FacilityTabs;
