import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { DataTableSkeleton } from '@carbon/react';
import { ApiError } from '../../../api/apiClient';
import { useCurrentUser } from '../../../context/currentUserContext';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import { showToast } from '../../../components/shared/toast/toast';
import { getToday } from '../../../utils/dates';
import type { Level } from '../../issues/types/issue.types';
import { useRecommendation } from '../../recommendations/hooks/useRecommendation';
import { whyBlocked } from '../../recommendations/utils/recommendationRules';
import { reassignRecommendation } from '../../recommendations/services/recommendationService';
import { peopleForMove } from '../../recommendations/services/backendRecommendationService';
import { levelsFor } from '../../recommendations/utils/levels';
import RecommendationSummary from '../../recommendations/components/RecommendationSummary';
import RecommendationNotFound from '../../recommendations/components/RecommendationNotFound';
import OverdueRecord from '../components/overdue/OverdueRecord';
import ReassignForm, { type PersonChoice } from '../components/overdue/ReassignForm';

function OverdueReassignPage() {
  const { id: code = '' } = useParams();
  const navigate = useNavigate();
  const { currentUser, users } = useCurrentUser();
  const { recommendation, issue, events, loading, failed } = useRecommendation(code);

  const [level, setLevel] = useState<Level | ''>('');
  const [newResponsiblePersonId, setNewResponsiblePersonId] = useState('');
  const [newCompletionDate, setNewCompletionDate] = useState('');
  const [reason, setReason] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);

  // The people who can take the work at the chosen level, from the backend.
  const recommendationId = recommendation?.backend?.recommendationId;
  const peopleKey = recommendationId && level !== '' ? `${recommendationId}:${level}` : '';
  const [loaded, setLoaded] = useState<{ key: string; people: PersonChoice[] }>({ key: '', people: [] });

  useEffect(() => {
    if (!peopleKey || !recommendationId || level === '') return;
    let current = true;
    peopleForMove(recommendationId, level).then((found) => {
      if (!current) return;
      setLoaded({
        key: peopleKey,
        people: found.map((person) => ({ id: person.userId, label: `${person.firstName} ${person.lastName} · ${person.email}` })),
      });
    });
    return () => {
      current = false;
    };
  }, [peopleKey, recommendationId, level]);

  // Never the person who let it go overdue.
  const people = (loaded.key === peopleKey ? loaded.people : []).filter(
    (person) => person.id !== recommendation?.responsiblePersonId
  );

  if (loading) {
    return <DataTableSkeleton columnCount={2} rowCount={5} showHeader={false} showToolbar={false} />;
  }

  if (!recommendation || !currentUser) {
    return (
      <div className="page">
        {failed && <ApiErrorNotice />}
        <RecommendationNotFound />
      </div>
    );
  }

  const blockedBecause = whyBlocked('reassign', recommendation, currentUser);
  const holder = users.find((user) => user.id === recommendation.responsiblePersonId);
  const holderText = holder ? `${holder.fullName} (${holder.cadre})` : recommendation.backend?.holderName || '—';
  const markedOverdue = [...events].reverse().find((event) => event.action === 'marked-overdue');

  function changeLevel(value: Level | '') {
    setLevel(value);
    setNewResponsiblePersonId('');
  }

  async function handleReassign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newCompletionDate === '' || newResponsiblePersonId === '' || level === '') {
      setShowErrors(true);
      return;
    }
    setBusy(true);
    try {
      await reassignRecommendation(recommendation!, level, newResponsiblePersonId, newCompletionDate, reason);
      showToast('Recommendation reassigned');
      navigate(`/recommendations/${code}`);
    } catch (error) {
      // The backend says why it refused (for example, a reason that is too short).
      showToast(error instanceof ApiError && error.status < 500 ? error.message : "Couldn't save. Is the server running?", 'error');
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Overdue and reassign</h1>
      </div>

      <RecommendationSummary recommendation={recommendation} />

      <div className="form-columns">
        <OverdueRecord
          dueDate={recommendation.dueDate}
          dateMarkedOverdue={markedOverdue?.at.slice(0, 10) ?? '—'}
          responsiblePerson={holderText}
          timesRedone={recommendation.timesRedone}
        />

        <ReassignForm
          newResponsiblePersonId={newResponsiblePersonId}
          newCompletionDate={newCompletionDate}
          reason={reason}
          people={people}
          levels={levelsFor(issue?.issueType)}
          level={level}
          loadingPeople={peopleKey !== '' && loaded.key !== peopleKey}
          onLevelChange={changeLevel}
          today={getToday()}
          showErrors={showErrors}
          blockedBecause={blockedBecause}
          busy={busy}
          onPersonChange={setNewResponsiblePersonId}
          onCompletionDateChange={setNewCompletionDate}
          onReasonChange={setReason}
          onSubmit={handleReassign}
        />
      </div>

      <p className="form-note">
        The new person must accept it. Every reassignment is kept in the recommendation's history,
        and Times redone goes up by 1.
      </p>
    </div>
  );
}

export default OverdueReassignPage;
