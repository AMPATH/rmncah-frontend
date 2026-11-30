import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button, Select, SelectItem, Tag, TextInput } from '@carbon/react';
import { useCurrentUser } from '../../../context/currentUserContext';
import type { Location, LocationType } from '../../../auth/locations';
import { showToast } from '../../../components/shared/toast/toast';
import { createLocation } from '../services/adminService';
import { parentTypesOf, placeTypeLabels } from '../utils/roleRules';
import '../admin.scss';

const placeTypes = Object.keys(placeTypeLabels) as LocationType[];

function PlaceBranch({ parent, locations, users }: { parent: string; locations: Location[]; users: Record<string, number> }) {
  const children = locations.filter((location) => location.parent === parent);
  if (children.length === 0) {
    return null;
  }
  return (
    <ul className="place-tree">
      {children.map((location) => (
        <li key={location.id}>
          <span className="place-tree__name">{location.name}</span>
          <Tag size="sm" type="outline">{placeTypeLabels[location.type]}</Tag>
          {users[location.name] > 0 && (
            <span className="place-tree__users">{users[location.name]} user(s)</span>
          )}
          <PlaceBranch parent={location.name} locations={locations} users={users} />
        </li>
      ))}
    </ul>
  );
}

function PlacesPage() {
  const { locations, users, reloadSetup } = useCurrentUser();
  const [name, setName] = useState('');
  const [type, setType] = useState<LocationType | ''>('');
  const [parent, setParent] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);

  const parentTypes = type === '' ? [] : parentTypesOf[type];
  const parentWords = parentTypes.map((parentType) => placeTypeLabels[parentType].toLowerCase()).join(' or ');
  const parentChoices = locations.filter((location) => parentTypes.includes(location.type));
  const usersPerPlace: Record<string, number> = {};
  for (const user of users) {
    for (const place of user.assignedLocations) {
      usersPerPlace[place] = (usersPerPlace[place] ?? 0) + 1;
    }
  }

  const nameTaken = locations.some((location) => location.name.toLowerCase() === name.trim().toLowerCase());
  const nameError = name.trim() === '' ? 'Enter the name' : nameTaken ? 'A location with this name already exists' : '';
  const parentError = parentTypes.length > 0 && parent === '' ? `Choose the ${parentWords} it belongs to` : '';

  function changeType(value: LocationType | '') {
    setType(value);
    setParent('');
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (nameError || parentError || type === '') {
      setShowErrors(true);
      return;
    }
    setBusy(true);
    try {
      await createLocation({ name: name.trim(), type, parent });
      reloadSetup();
      showToast(`${name.trim()} added`);
      setName('');
      setType('');
      setParent('');
      setShowErrors(false);
    } catch {
      showToast("Couldn't save the location. Is the server running?", 'error');
    }
    setBusy(false);
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Locations</h1>
          <p className="page-subtitle">
            Counties, sub-counties, PCNs, facilities and community units. Users see records at their locations
            and everything under them.
          </p>
        </div>
      </div>

      <div className="admin-places">
        <section className="form-card">
          <h2 className="form-section-title">Hierarchy</h2>
          {locations.length === 0 ? (
            <p className="empty-note">No locations yet. Start with a county.</p>
          ) : (
            <PlaceBranch parent="" locations={locations} users={usersPerPlace} />
          )}
        </section>

        <form className="form-card form-stack" onSubmit={handleAdd} noValidate>
          <h2 className="form-section-title">Add a location</h2>

          <Select
            id="placeType"
            labelText="Type"
            value={type}
            onChange={(event) => changeType(event.target.value as LocationType | '')}
            invalid={showErrors && type === ''}
            invalidText="Choose the type"
          >
            <SelectItem value="" text="Select type" />
            {placeTypes.map((placeType) => (
              <SelectItem key={placeType} value={placeType} text={placeTypeLabels[placeType]} />
            ))}
          </Select>

          {parentTypes.length > 0 && (
            <Select
              id="placeParent"
              labelText={`Belongs to (${parentWords})`}
              value={parent}
              onChange={(event) => setParent(event.target.value)}
              invalid={showErrors && parentError !== ''}
              invalidText={parentError}
              helperText={parentChoices.length === 0 ? `Add a ${parentWords} first` : undefined}
            >
              <SelectItem value="" text="Select" />
              {parentChoices.map((location) => (
                <SelectItem
                  key={location.id}
                  value={location.name}
                  text={parentTypes.length > 1 ? `${location.name} (${placeTypeLabels[location.type]})` : location.name}
                />
              ))}
            </Select>
          )}

          <TextInput
            id="placeName"
            labelText="Name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            invalid={showErrors && nameError !== ''}
            invalidText={nameError}
          />

          <div>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Add location'}
            </Button>
          </div>
          <p className="field-hint">
            Renaming and removing locations come with the backend: records refer to locations by name for now.
          </p>
        </form>
      </div>
    </div>
  );
}

export default PlacesPage;
