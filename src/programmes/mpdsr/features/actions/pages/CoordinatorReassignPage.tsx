import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { DataTableSkeleton, InlineNotification } from '@carbon/react';
import { useApiData } from '../../../hooks/useApiData';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import InfoList from '../../../components/shared/InfoList';
import { showToast } from '../../../components/shared/toast/toast';
import { getToday } from '../../../utils/dates';
import { reasonOf } from '../../../utils/problems';
import { getBackendPlaceTree } from '../../../auth/backendLocations';
import type { Level } from '../../issues/types/issue.types';
import ReassignForm, { type PersonChoice } from '../components/overdue/ReassignForm';
import {
  eligiblePeople,
  escalationTypeLabels,
  getMyEscalations,
  placeAt,
  reassignEscalated,
  type MyEscalation,
} from '../services/escalationService';

const levels: Level[] = ['facility', 'sub-county', 'county'];

// A PCN Coordinator reassigns work they claimed. They can't read the case, so everything here
// comes from the escalation itself.
function CoordinatorReassignPage() {
  const { assignmentId = '' } = useParams();
  const navigate = useNavigate();
  const escalations = useApiData<MyEscalation[]>(getMyEscalations, []);
  const tree = useApiData(getBackendPlaceTree, null);
  const item = escalations.data.find((escalation) => escalation.assignmentId === assignmentId);

  const [level, setLevel] = useState<Level | ''>('');
  const [personId, setPersonId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [reason, setReason] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);

  const peopleKey = item && level !== '' ? `${item.recommendationId}:${level}` : '';
  const [loaded, setLoaded] = useState<{ key: string; people: PersonChoice[]; failed: string }>({ key: '', people: [], failed: '' });

  useEffect(() => {
    if (!peopleKey || !item || level === '') return;
    let current = true;
    eligiblePeople(item.recommendationId, level)
      .then((found) => {
        if (current)
          setLoaded({ key: peopleKey, failed: '', people: found.map((person) => ({ id: person.userId, label: `${person.firstName} ${person.lastName} · ${person.email}` })) });
      })
      .catch((error) => {
        if (current) setLoaded({ key: peopleKey, people: [], failed: reasonOf(error) });
      });
    return () => {
      current = false;
    };
  }, [peopleKey, item, level]);

  if (escalations.loading) {
    return <DataTableSkeleton columnCount={2} rowCount={5} showHeader={false} showToolbar={false} />;
  }

  if (!item) {
    return (
      <div className="page">
        {escalations.failed && <ApiErrorNotice error={escalations.error} />}
        <div className="page-header">
          <h1>Overdue and reassign</h1>
        </div>
        <p className="empty-note">This isn't in your claimed work. It may have been reassigned already.</p>
      </div>
    );
  }

  const current = loaded.key === peopleKey ? loaded : { people: [], failed: '' };
  // Never the person who had it.
  const people = current.people.filter((person) => person.id !== item.responsibleUserId);
  const place = item.facilityId && tree.data && level !== '' ? placeAt(level, item.facilityId, tree.data.locations) : null;
  const blockedBecause = item.facilityId ? '' : "The backend doesn't tell coordinators which facility this is yet, so it can't be reassigned from here.";

  const overdue = item.type === 'OVERDUE';

  function changeLevel(value: Level | '') {
    setLevel(value);
    setPersonId('');
  }

  async function handleReassign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Only overdue work gets a new completion date; the backend keeps the date for the rest.
    if (level === '' || personId === '' || (overdue && dueDate === '')) {
      setShowErrors(true);
      return;
    }
    if (!place) {
      showToast(`Couldn't find the ${level} for this recommendation.`, 'error');
      return;
    }
    setBusy(true);
    try {
      await reassignEscalated(item!.assignmentId, { level, place, personId, ...(overdue ? { dueDate } : {}), reason });
      showToast('Recommendation reassigned');
      navigate('/actions/overdue');
    } catch (error) {
      showToast(`Couldn't save. ${reasonOf(error)}`, 'error');
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Overdue and reassign</h1>
      </div>

      {blockedBecause && <InlineNotification kind="warning" lowContrast hideCloseButton title="Can't reassign yet" subtitle={blockedBecause} />}
      {current.failed && (
        <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load who can take it" subtitle={current.failed} />
      )}

      <div className="form-columns">
        <section className="form-card">
          <h2 className="form-section-title">Recorded by system</h2>
          <InfoList
            items={[
              { label: 'Recommendation', value: item.recommendation },
              { label: 'Case', value: item.caseNumber },
              { label: 'Why it came to you', value: escalationTypeLabels[item.type] ?? item.type },
              { label: 'Due date', value: item.dueDate },
              { label: 'Current responsible person', value: item.responsibleUserName },
            ]}
          />
        </section>

        <ReassignForm
          newResponsiblePersonId={personId}
          newCompletionDate={dueDate}
          reason={reason}
          people={people}
          levels={levels}
          level={level}
          loadingPeople={peopleKey !== '' && loaded.key !== peopleKey}
          onLevelChange={changeLevel}
          today={getToday()}
          keptCompletionDate={overdue ? undefined : item.dueDate}
          showErrors={showErrors}
          blockedBecause={blockedBecause}
          busy={busy}
          onPersonChange={setPersonId}
          onCompletionDateChange={setDueDate}
          onReasonChange={setReason}
          onSubmit={handleReassign}
        />
      </div>

      <p className="form-note">
        The new person must accept it. Every reassignment is kept in the recommendation's history.
      </p>
    </div>
  );
}

export default CoordinatorReassignPage;
