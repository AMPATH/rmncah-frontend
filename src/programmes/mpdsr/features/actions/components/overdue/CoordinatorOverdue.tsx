import { useState } from 'react';
import { Link } from 'react-router';
import './CoordinatorOverdue.scss';
import { DataTableSkeleton, Tag } from '@carbon/react';
import { useApiData } from '../../../../hooks/useApiData';
import ApiErrorNotice from '../../../../components/shared/ApiErrorNotice';
import { showToast } from '../../../../components/shared/toast/toast';
import { reasonOf } from '../../../../utils/problems';
import BusyButton from '../../../../../../app/components/BusyButton';
import {
  claimEscalation,
  escalationTypeLabels,
  getAvailableEscalations,
  getMyEscalations,
  type AvailableEscalation,
  type MyEscalation,
} from '../../services/escalationService';

interface CoordinatorOverdueProps {
  canClaim: boolean;
}

// What a PCN Coordinator sees: work escalated to coordinators that nobody has claimed yet, and the
// work they claimed, ready to reassign.
function CoordinatorOverdue({ canClaim }: CoordinatorOverdueProps) {
  const available = useApiData<AvailableEscalation[]>(() => (canClaim ? getAvailableEscalations() : Promise.resolve([])), []);
  const mine = useApiData<MyEscalation[]>(getMyEscalations, []);
  const [claiming, setClaiming] = useState('');

  async function claim(item: AvailableEscalation) {
    setClaiming(item.id);
    try {
      await claimEscalation(item.id);
      showToast('Claimed. It is now in Yours to reassign.');
      available.reload();
      mine.reload();
    } catch (error) {
      showToast(`Couldn't claim it. ${reasonOf(error)}`, 'error');
    } finally {
      setClaiming('');
    }
  }

  return (
    <>
      {canClaim && (
        <section className="coordinator-section" aria-labelledby="waiting-title">
          <h2 id="waiting-title">Waiting for a coordinator</h2>
          {available.failed && <ApiErrorNotice error={available.error} />}
          {available.loading ? (
            <DataTableSkeleton columnCount={4} rowCount={2} showHeader={false} showToolbar={false} />
          ) : available.data.length === 0 ? (
            <p className="empty-note">Nothing is waiting for a coordinator.</p>
          ) : (
            <ul className="coordinator-list">
              {available.data.map((item) => (
                <li key={item.id} className="coordinator-item">
                  <div>
                    <Tag size="sm" type="red">
                      {escalationTypeLabels[item.type] ?? item.type}
                    </Tag>
                    <p className="coordinator-item__title">{item.facilityName ?? 'Facility not given'}</p>
                    <p className="coordinator-item__meta">Was due {item.dueDate}</p>
                  </div>
                  <BusyButton
                    busy={claiming === item.id}
                    busyText="Claiming…"
                    size="sm"
                    disabled={claiming !== ''}
                    onClick={() => void claim(item)}
                  >
                    Claim
                  </BusyButton>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="coordinator-section" aria-labelledby="mine-title">
        <h2 id="mine-title">Yours to reassign</h2>
        {mine.failed && <ApiErrorNotice error={mine.error} />}
        {mine.loading ? (
          <DataTableSkeleton columnCount={4} rowCount={2} showHeader={false} showToolbar={false} />
        ) : mine.data.length === 0 ? (
          <p className="empty-note">You have no escalated work to reassign.</p>
        ) : (
          <ul className="coordinator-list">
            {mine.data.map((item) => (
              <li key={item.id} className="coordinator-item">
                <div>
                  <Tag size="sm" type="red">
                    {escalationTypeLabels[item.type] ?? item.type}
                  </Tag>
                  <p className="coordinator-item__title">{item.recommendation}</p>
                  <p className="coordinator-item__meta">
                    Case {item.caseNumber} · with {item.responsibleUserName} · was due {item.dueDate}
                  </p>
                </div>
                <Link className="cds--btn cds--btn--sm cds--btn--primary" to={`/actions/overdue/${item.assignmentId}`}>
                  Reassign
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default CoordinatorOverdue;
