import { useEffect, useState } from 'react';
import { ComboBox } from '@carbon/react';
import {
  listCommunityUnits,
  listCounties,
  listFacilities,
  listSubCounties,
  type OrgLevel,
  type Place,
  type PlaceChoice,
} from '../services/platformApi';

interface Props {
  level: OrgLevel;
  onChange: (place: PlaceChoice | null) => void;
}

// Loads a list when its parent is chosen. Lists for an earlier parent are not shown.
// Gives null until the list for the current parent has loaded.
function usePlaces(parentId: string | null, load: (id: string) => Promise<Place[]>): Place[] | null {
  const [loaded, setLoaded] = useState<{ parentId: string; places: Place[] } | null>(null);
  useEffect(() => {
    if (parentId === null) return;
    let cancelled = false;
    load(parentId)
      .then((places) => {
        if (!cancelled) setLoaded({ parentId, places });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ parentId, places: [] });
      });
    return () => {
      cancelled = true;
    };
    // load is a stable module function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parentId]);
  return parentId !== null && loaded?.parentId === parentId ? loaded.places : null;
}

const ROOT = 'root';

interface PlaceSelectProps {
  id: string;
  label: string;
  places: Place[] | null;
  // Shown when the list has loaded and is empty.
  emptyText: string;
  value: string;
  onPick: (id: string) => void;
}

function placeholderFor(label: string, places: Place[] | null, emptyText: string) {
  if (places === null) return 'Nothing to choose';
  if (places.length === 0) return emptyText;
  return `Type or choose a ${label.toLowerCase()}`;
}

// A list you can type into, so long facility lists stay usable.
function PlaceSelect({ id, label, places, emptyText, value, onPick }: PlaceSelectProps) {
  const items = places ?? [];
  return (
    <ComboBox<Place>
      id={id}
      titleText={label}
      placeholder={placeholderFor(label, places, emptyText)}
      items={items}
      itemToString={(place) => place?.name ?? ''}
      selectedItem={items.find((place) => place.id === value) ?? null}
      disabled={items.length === 0}
      shouldFilterItem={({ item, inputValue }) => item.name.toLowerCase().includes((inputValue ?? '').toLowerCase())}
      onChange={({ selectedItem }) => onPick(selectedItem?.id ?? '')}
    />
  );
}

// Picks the place a role covers, from county down to the role's level.
function PlacePicker({ level, onChange }: Props) {
  const [countyId, setCountyId] = useState('');
  const [subCountyId, setSubCountyId] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [unitId, setUnitId] = useState('');

  const counties = usePlaces(ROOT, () => listCounties());
  const subCounties = usePlaces(countyId || null, listSubCounties);
  const facilities = usePlaces(level === 'FACILITY' || level === 'COMMUNITY' ? subCountyId || null : null, listFacilities);
  const units = usePlaces(level === 'COMMUNITY' ? facilityId || null : null, listCommunityUnits);

  const chosen: Record<OrgLevel, string> = {
    COUNTY: countyId,
    SUB_COUNTY: subCountyId,
    FACILITY: facilityId,
    COMMUNITY: unitId,
  };
  const placeId = chosen[level];

  useEffect(() => {
    onChange(placeId ? { level, id: placeId } : null);
    // onChange comes from the parent's state setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, placeId]);

  return (
    <div className="place-picker">
      <PlaceSelect
        id="place-county"
        label="County"
        places={counties}
        emptyText="No counties yet"
        value={countyId}
        onPick={(id) => {
          setCountyId(id);
          setSubCountyId('');
          setFacilityId('');
          setUnitId('');
        }}
      />
      {level !== 'COUNTY' && (
        <PlaceSelect
          id="place-sub-county"
          label="Sub-county"
          places={subCounties}
          emptyText="No sub-counties in this county yet"
          value={subCountyId}
          onPick={(id) => {
            setSubCountyId(id);
            setFacilityId('');
            setUnitId('');
          }}
        />
      )}
      {(level === 'FACILITY' || level === 'COMMUNITY') && (
        <PlaceSelect
          id="place-facility"
          label="Facility"
          places={facilities}
          emptyText="No facilities in this sub-county yet"
          value={facilityId}
          onPick={(id) => {
            setFacilityId(id);
            setUnitId('');
          }}
        />
      )}
      {level === 'COMMUNITY' && (
        <PlaceSelect
          id="place-unit"
          label="Community unit"
          places={units}
          emptyText="No community units at this facility yet"
          value={unitId}
          onPick={setUnitId}
        />
      )}
    </div>
  );
}

export default PlacePicker;
