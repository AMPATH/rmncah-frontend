import { Select, SelectItem } from '@carbon/react';
import type { DashboardFilterValues } from '../types/dashboard.types';
import { caseStatusLabels, caseTypeLabels } from '../utils/reportPanels';

export interface PlaceOption {
  id: string;
  name: string;
}

interface DashboardFiltersProps {
  filters: DashboardFilterValues;
  counties: PlaceOption[];
  subCounties: PlaceOption[];
  facilities: PlaceOption[];
  onFilterChange: (name: keyof DashboardFilterValues, value: string) => void;
}

function DashboardFilters({ filters, counties, subCounties, facilities, onFilterChange }: DashboardFiltersProps) {
  // A place box with one choice or none has nothing to choose: it is left out.
  const choice = (places: PlaceOption[]) => places.length > 1;
  return (
    <div className="dashboard-filters">
      {choice(counties) && (
        <Select
          id="filterCounty"
          labelText="County"
          value={filters.county}
          onChange={(event) => onFilterChange('county', event.target.value)}
        >
          <SelectItem value="" text="All counties" />
          {counties.map((place) => (
            <SelectItem key={place.id} value={place.id} text={place.name} />
          ))}
        </Select>
      )}

      {choice(subCounties) && (
        <Select
          id="filterSubCounty"
          labelText="Sub-county"
          value={filters.subCounty}
          onChange={(event) => onFilterChange('subCounty', event.target.value)}
        >
          <SelectItem value="" text="All sub-counties" />
          {subCounties.map((place) => (
            <SelectItem key={place.id} value={place.id} text={place.name} />
          ))}
        </Select>
      )}

      {choice(facilities) && (
        <Select
          id="filterFacility"
          labelText="Facility"
          value={filters.facility}
          onChange={(event) => onFilterChange('facility', event.target.value)}
        >
          <SelectItem value="" text="All facilities" />
          {facilities.map((place) => (
            <SelectItem key={place.id} value={place.id} text={place.name} />
          ))}
        </Select>
      )}

      <Select
        id="filterCaseType"
        labelText="Case type"
        value={filters.caseType}
        onChange={(event) => onFilterChange('caseType', event.target.value)}
      >
        <SelectItem value="" text="All types" />
        {Object.entries(caseTypeLabels).map(([value, text]) => (
          <SelectItem key={value} value={value} text={text} />
        ))}
      </Select>

      <Select
        id="filterStatus"
        labelText="Case status"
        value={filters.status}
        onChange={(event) => onFilterChange('status', event.target.value)}
      >
        <SelectItem value="" text="All statuses" />
        {Object.entries(caseStatusLabels)
          .filter(([value]) => value !== 'DRAFT')
          .map(([value, text]) => (
            <SelectItem key={value} value={value} text={text} />
          ))}
      </Select>

      <Select
        id="filterPeriod"
        labelText="Period"
        value={filters.period}
        onChange={(event) => onFilterChange('period', event.target.value)}
      >
        <SelectItem value="" text="All time" />
        <SelectItem value="this-month" text="This month" />
        <SelectItem value="last-3-months" text="Last 3 months" />
        <SelectItem value="last-6-months" text="Last 6 months" />
        <SelectItem value="this-year" text="This year" />
      </Select>
    </div>
  );
}

export default DashboardFilters;
