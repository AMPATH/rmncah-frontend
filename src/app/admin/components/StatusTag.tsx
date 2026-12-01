import { Tag } from '@carbon/react';
import type { BackendUser } from '../services/platformApi';
import { statusLabels } from '../utils/roleRules';

const colours = { ACTIVE: 'green', PENDING: 'blue', INACTIVE: 'gray', DEACTIVATED: 'red' } as const;

function StatusTag({ status }: { status: BackendUser['status'] }) {
  return (
    <Tag size="sm" type={colours[status]}>
      {statusLabels[status]}
    </Tag>
  );
}

export default StatusTag;
