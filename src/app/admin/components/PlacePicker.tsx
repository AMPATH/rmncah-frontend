import { useEffect, useState } from 'react';
import { ComboBox, InlineNotification } from '@carbon/react';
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
function usePlaces(parentId: string | null, load: (id: string) => Promise<Place[]>) {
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
  return parentId !== null && loaded?.parentId === parentId ? loaded.places : [];
}

const ROOT = 'root';

// A list you can type into, so long facility lists stay usable.
function PlaceSelect({ id, label, places, value, onPick }: { id: string; label: string; places: Place[]; value: string; onPick: (id: string) => void }) {
  return (
    <ComboBox<Place>
      id={id}
      titleText={label}
      placeholder={places.length === 0 ? 'Nothing to choose' : `Type or choose a ${label.toLowerCase()}`}
      items={places}
      itemToString={(place) => place?.name ?? ''}
      selectedItem={places.find((place) => place.id === value) ?? null}
      disabled={places.length === 0}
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
    PCN: '',
    FACILITY: facilityId,
    COMMUNITY: unitId,
  };
  const placeId = chosen[level];

  useEffect(() => {
    onChange(placeId ? { level, id: placeId } : null);
    // onChange comes from the parent's state setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, placeId]);

  if (level === 'PCN') {
    return (
      <InlineNotification
        kind="info"
        lowContrast
        hideCloseButton
        title="PCN roles can't be given yet"
        subtitle="The backend has no list of PCNs to choose from."
      />
    );
  }

  return (
    <div className="place-picker">
      <PlaceSelect
        id="place-county"
        label="County"
        places={counties}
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
          value={facilityId}
          onPick={(id) => {
            setFacilityId(id);
            setUnitId('');
          }}
        />
      )}
      {level === 'COMMUNITY' && (
        <PlaceSelect id="place-unit" label="Community unit" places={units} value={unitId} onPick={setUnitId} />
      )}
    </div>
  );
}

export default PlacePicker;
