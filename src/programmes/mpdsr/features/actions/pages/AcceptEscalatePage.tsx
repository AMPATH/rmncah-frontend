import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { DataTableSkeleton } from '@carbon/react';
import { USES_BACKEND } from '../../../config/dataSource';
import { ApiError } from '../../../api/apiClient';
import { useCurrentUser } from '../../../context/currentUserContext';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import { showToast } from '../../../components/shared/toast/toast';
import type { Level } from '../../issues/types/issue.types';
import { useRecommendation } from '../../recommendations/hooks/useRecommendation';
import { whyBlocked } from '../../recommendations/utils/recommendationRules';
import { acceptRecommendation, escalateRecommendation } from '../../recommendations/services/recommendationService';
import { peopleForMove } from '../../recommendations/services/backendRecommendationService';
import RecommendationSummary from '../../recommendations/components/RecommendationSummary';
import RecommendationNotFound from '../../recommendations/components/RecommendationNotFound';
import AcceptancePanel from '../components/accept-escalate/AcceptancePanel';
import EscalateForm from '../components/accept-escalate/EscalateForm';
import type { EscalationAction } from '../types/action.types';
import { useApiData } from '../../../hooks/useApiData';
import { daysText, defaultEscalationMatrix, getEscalationMatrix } from '../../recommendations/services/escalationMatrix';
import { responsiblePeople } from '../../issues/utils/responsiblePeople';

function AcceptEscalatePage() {
  const { id: code = '' } = useParams();
  const navigate = useNavigate();
  const { currentUser, users, locations } = useCurrentUser();
  const { recommendation, issue, loading, failed } = useRecommendation(code);
  const { data: matrix } = useApiData(getEscalationMatrix, defaultEscalationMatrix);

  const [action, setAction] = useState<EscalationAction | ''>('');
  const [targetLevel, setTargetLevel] = useState<Level | ''>('');
  const [targetPersonId, setTargetPersonId] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  // On the backend: the people at the chosen level, from the backend.
  const recommendationId = recommendation?.backend?.recommendationId;
  const peopleKey = USES_BACKEND && recommendationId && targetLevel !== '' ? `${recommendationId}:${targetLevel}` : '';
  const [loaded, setLoaded] = useState<{ key: string; people: { id: string; label: string }[] }>({ key: '', people: [] });

  useEffect(() => {
    if (!peopleKey || !recommendationId || targetLevel === '') return;
    let current = true;
    peopleForMove(recommendationId, targetLevel).then((found) => {
      if (!current) return;
      setLoaded({
        key: peopleKey,
        people: found.map((person) => ({
          id: person.userId,
          label: `${person.firstName} ${person.lastName} · ${person.email}`,
        })),
      });
    });
    return () => {
      current = false;
    };
  }, [peopleKey, recommendationId, targetLevel]);

  const backendPeople = loaded.key === peopleKey ? loaded.people : [];
  const loadingPeople = peopleKey !== '' && loaded.key !== peopleKey;

  // Only people at the new level in the issue's county, never the person moving it.
  const peopleAtLevel = (
    USES_BACKEND
      ? backendPeople
      : responsiblePeople(users, locations, issue?.loggedAt ?? '', targetLevel).map((user) => ({
          id: user.id,
          label: `${user.fullName} (${user.cadre})`,
        }))
  ).filter((person) => person.id !== currentUser?.id);

  function changeLevel(level: Level | '') {
    setTargetLevel(level);
    setTargetPersonId('');
  }

  async function run(save: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await save();
      showToast(message);
      navigate(`/recommendations/${code}`);
    } catch (error) {
      // The backend says why it refused (for example, the assignment is no longer waiting).
      showToast(error instanceof ApiError && error.status < 500 ? error.message : "Couldn't save. Is the server running?", 'error');
      setBusy(false);
    }
  }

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

  const blockedBecause = whyBlocked('accept', recommendation, currentUser);
  const moveBlockedBecause = whyBlocked('move', recommendation, currentUser);
  const holder = users.find((user) => user.id === recommendation.responsiblePersonId);
  const holderText = holder ? `${holder.fullName} (${holder.cadre})` : recommendation.backend?.holderName || '—';
  // On the backend each facility's escalation matrix sets the days (3 unless the admin changes it).
  const deadline = USES_BACKEND
    ? 'the facility\'s set days (3 by default)'
    : daysText(matrix[recommendation.level === '' ? 'facility' : recommendation.level]);

  function handleAccept() {
    run(() => acceptRecommendation(recommendation!, currentUser!.id), 'Recommendation accepted');
  }

  function handleMove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action === '' || targetLevel === '' || targetPersonId === '' || reason.trim().length < 3) {
      return;
    }
    run(
      () =>
        escalateRecommendation(recommendation!, currentUser!.id, action, targetLevel, targetPersonId, reason.trim(), issue?.issueType),
      action === 'escalate' ? 'Recommendation escalated' : 'Recommendation de-escalated'
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>{blockedBecause === '' ? 'Accept or escalate' : 'Escalate or de-escalate'}</h1>
      </div>

      <RecommendationSummary recommendation={recommendation} />

      <div className="form-columns">
        {recommendation.status === 'Pending acceptance' && (
          <AcceptancePanel
            assignedTo={holderText}
            deadline={deadline}
            blockedBecause={blockedBecause}
            busy={busy}
            onAccept={handleAccept}
          />
        )}

        <EscalateForm
          currentLevel={recommendation.level}
          issueType={issue?.issueType}
          action={action}
          targetLevel={targetLevel}
          targetPersonId={targetPersonId}
          reason={reason}
          people={peopleAtLevel}
          loadingPeople={loadingPeople}
          blockedBecause={moveBlockedBecause}
          busy={busy}
          onActionChange={(value) => {
            setAction(value);
            changeLevel('');
          }}
          onTargetLevelChange={changeLevel}
          onTargetPersonChange={setTargetPersonId}
          onReasonChange={setReason}
          onSubmit={handleMove}
        />
      </div>

      {recommendation.status === 'Pending acceptance' && (
      <p className="form-note">
        No acceptance in {deadline}: auto-escalated to the PCN coordinator with the comment
        "Auto-escalated to PCN to reassign or action". They either reassign (the new person must
        accept) or accept it, and it moves to In progress on their desk.
      </p>
      )}
    </div>
  );
}

export default AcceptEscalatePage;
