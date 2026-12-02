import { useMemo } from 'react';
import { Checkbox } from '@carbon/react';
import type { BackendPermission } from '../services/platformApi';
import { groupPermissions } from '../utils/roleAdmin';

interface Props {
  permissions: BackendPermission[];
  chosen: string[];
  onChange: (chosen: string[]) => void;
  disabled?: boolean;
}

// Every permission of the programme, grouped by area, each area with "Select all".
function PermissionChecklist({ permissions, chosen, onChange, disabled = false }: Props) {
  const groups = useMemo(() => groupPermissions(permissions), [permissions]);
  const picked = new Set(chosen);

  const set = (ids: string[], on: boolean) => {
    const next = new Set(picked);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    onChange([...next]);
  };

  if (permissions.length === 0) return <p className="platform__muted">This programme has no permissions to give.</p>;

  return (
    <div className="permission-checklist">
      <p className="platform__count">
        {chosen.length} of {permissions.length} permissions chosen
      </p>
      {groups.map((group) => {
        const ids = group.permissions.map((permission) => permission.id);
        const count = ids.filter((id) => picked.has(id)).length;
        return (
          <fieldset key={group.area} className="permission-checklist__group">
            <legend>
              <Checkbox
                id={`area-${group.area}`}
                labelText={`${group.label} (${count}/${ids.length})`}
                checked={count === ids.length}
                indeterminate={count > 0 && count < ids.length}
                disabled={disabled}
                onChange={(_, { checked }) => set(ids, checked)}
              />
            </legend>
            <div className="permission-checklist__items">
              {group.permissions.map((permission) => (
                <Checkbox
                  key={permission.id}
                  id={`permission-${permission.id}`}
                  labelText={permission.name}
                  helperText={permission.description ?? permission.code}
                  checked={picked.has(permission.id)}
                  disabled={disabled}
                  onChange={(_, { checked }) => set([permission.id], checked)}
                />
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

export default PermissionChecklist;
