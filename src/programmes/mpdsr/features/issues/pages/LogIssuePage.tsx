import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Button, InlineNotification } from '@carbon/react';
import { Checkmark, Location as LocationIcon } from '@carbon/icons-react';
import type { DraftRecommendation, IssueType, Setting } from '../types/issue.types';
import CaseFields from '../components/log-issue/CaseFields';
import CauseFields from '../components/log-issue/CauseFields';
import CommentsField from '../components/log-issue/CommentsField';
import ContributingFactors from '../components/log-issue/ContributingFactors';
import DateFields from '../components/log-issue/DateFields';
import LocationFields from '../components/log-issue/LocationFields';
import PeriodDetailFields from '../components/log-issue/PeriodDetailFields';
import PersonFields from '../components/log-issue/PersonFields';
import BirthOutcomeField from '../components/log-issue/BirthOutcomeField';
import NearMissFields from '../components/log-issue/NearMissFields';
import { birthOutcomeLabels, emptyNearMiss, type BirthOutcome, type NearMissInfo } from '../types/nearMiss.types';
import { nearMissProblems } from '../utils/nearMiss';
import RecommendationsStep from '../components/log-issue/RecommendationsStep';
import ReviewStep from '../components/log-issue/ReviewStep';
import { delayLevels } from '../constants/delayFactors';
import { allNotApplicable, delayGaps, delaysMissing, delaysWithFactors, realFactors, toggleDelayChoice } from '../utils/delayRecommendations';
import { addDays, daysBetween, getToday, yearsBetween } from '../../../utils/dates';
import { showToast } from '../../../components/shared/toast/toast';
import { clearDraft, draftKeyFor, loadDraft, saveDraft } from '../utils/logIssueDraft';
import type { LogIssueDraft } from '../utils/logIssueDraft';
import { useCurrentUser } from '../../../context/currentUserContext';
import { placesAbove } from '../../../auth/locations';
import { createIssueWithRecommendations, getIssues } from '../services/issueService';
import type { NewIssue, StoredIssue } from '../services/issueService';
import DuplicateWarning from '../components/log-issue/DuplicateWarning';
import { findDuplicates } from '../utils/duplicates';
import BackButton from '../../../components/layout/BackButton';
import { useApiData } from '../../../hooks/useApiData';
import { PHONE_QUERY, useMediaQuery } from '../../../hooks/useMediaQuery';
import { causeOptionsFor, getCausesOfDeath } from '../services/causeService';
import { emptyDelayLevels, getDelayLevels } from '../services/contributingFactorService';
import type { CauseOfDeath } from '../services/causeService';
import './LogIssuePage.scss';
import { reasonOf } from '../../../utils/problems';
import BusyButton from '../../../../../app/components/BusyButton';

const MAX_PERINATAL_AGE_DAYS = 42;

// Where it is logged is not a step: it sits above the steps, and is asked on the first one only when there is a choice.
const steps = ['Case', 'Delays and cause', 'Dates', 'Recommendations', 'Review'];
// Drafts saved before Location stopped being a step count one step more.
const DRAFT_VERSION = 2;
const lastStep = steps.length - 1;

const labels: Record<string, string> = {
  facility: 'Facility',
  community: 'Community',
  perinatal: 'Perinatal',
  maternal: 'Maternal',
  'near-miss': 'Near miss',
  antenatal: 'Antenatal',
  intrapartum: 'Intrapartum',
  postpartum: 'Postpartum',
  female: 'Female',
  male: 'Male',
};

function LogIssuePage() {
  const navigate = useNavigate();

  const [furthestStep, setFurthestStep] = useState(0);

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedStep = Number(searchParams.get('step') ?? '1') - 1;
  const step = Number.isInteger(requestedStep)
    ? Math.min(Math.max(requestedStep, 0), furthestStep)
    : 0;

  function setStep(index: number) {
    setSearchParams({ step: String(index + 1) });
  }

  const [setting, setSetting] = useState<Setting | ''>('');
  const [loggedAt, setLoggedAt] = useState('');
  const [issueType, setIssueType] = useState<IssueType | ''>('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [causeOfDeath, setCauseOfDeath] = useState('');
  const [periodOfDeath, setPeriodOfDeath] = useState('');
  const [gestationWeeks, setGestationWeeks] = useState('');
  const [daysPostpartum, setDaysPostpartum] = useState('');
  const [dateOfDeath, setDateOfDeath] = useState('');
  const [dateOfNotification, setDateOfNotification] = useState('');
  const [selectedFactors, setSelectedFactors] = useState<string[]>([]);
  const [comments, setComments] = useState('');
  const [birthOutcome, setBirthOutcome] = useState<BirthOutcome | ''>('');
  const [nearMiss, setNearMiss] = useState<NearMissInfo>(emptyNearMiss);
  const [recommendationTexts, setRecommendationTexts] = useState<Record<string, string>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);

  const phone = useMediaQuery(PHONE_QUERY);
  const causesData = useApiData<CauseOfDeath[]>(getCausesOfDeath, []);
  const delayData = useApiData(getDelayLevels, emptyDelayLevels);
  const issuesData = useApiData<StoredIssue[]>(getIssues, []);
  const duplicates = findDuplicates(issuesData.data, { issueType, loggedAt, dateOfDeath, dateOfNotification });
  const causeOptions = causeOptionsFor(causesData.data, issueType);
  const { currentUser, locations, scope } = useCurrentUser();

  const loggedAtOptions = locations
    .filter(
      (location) =>
        scope.has(location.name) &&
        location.type === (setting === 'community' ? 'community-unit' : 'facility')
    )
    .map((location) => location.name);

  const roleSetting: Setting | '' =
    currentUser?.role === 'CHP' ? 'community' : currentUser?.role === 'FACILITY_REPORTER' ? 'facility' : '';
  const onlyPlace = loggedAtOptions.length === 1 ? loggedAtOptions[0] : '';
  const placeFixed = roleSetting !== '' && onlyPlace !== '';

  // A CHP always reports from the community and a facility reporter from a facility,
  // and when there is only one place to choose it is chosen for them.
  if (roleSetting !== '' && setting === '') {
    setSetting(roleSetting);
  }
  if (setting !== '' && loggedAt === '' && onlyPlace !== '') {
    setLoggedAt(onlyPlace);
  }

  const above = placesAbove(loggedAt, locations);
  const subCounty = above.find((location) => location.type === 'sub-county')?.name ?? '';
  const county = above.find((location) => location.type === 'county')?.name ?? '';

  const draftKey = draftKeyFor(currentUser?.id ?? 'anonymous');
  const [offeredDraft, setOfferedDraft] = useState<LogIssueDraft | null | undefined>(undefined);

  // Look for a saved draft once, when the user is known.
  if (currentUser && offeredDraft === undefined) {
    setOfferedDraft(loadDraft(draftKey));
  }

  useEffect(() => {
    if (offeredDraft !== null || setting === '' || (step === 0 && issueType === '')) {
      return;
    }
    saveDraft(draftKey, {
      version: DRAFT_VERSION,
      savedAt: new Date().toISOString(),
      step,
      furthestStep,
      setting,
      loggedAt,
      issueType,
      dateOfBirth,
      gender,
      causeOfDeath,
      periodOfDeath,
      gestationWeeks,
      daysPostpartum,
      dateOfDeath,
      dateOfNotification,
      selectedFactors,
      comments,
      birthOutcome,
      nearMiss,
      recommendationTexts,
    });
  });

  function continueDraft(draft: LogIssueDraft) {
    setSetting(draft.setting);
    setLoggedAt(draft.loggedAt);
    setIssueType(draft.issueType);
    setDateOfBirth(draft.dateOfBirth);
    setGender(draft.gender);
    setCauseOfDeath(draft.causeOfDeath);
    setPeriodOfDeath(draft.periodOfDeath);
    setGestationWeeks(draft.gestationWeeks);
    setDaysPostpartum(draft.daysPostpartum);
    setDateOfDeath(draft.dateOfDeath);
    setDateOfNotification(draft.dateOfNotification);
    setSelectedFactors(draft.selectedFactors);
    setComments(draft.comments);
    setBirthOutcome(draft.birthOutcome ?? '');
    setNearMiss({ ...emptyNearMiss, ...draft.nearMiss });
    setRecommendationTexts(draft.recommendationTexts ?? {});
    const shift = draft.version === DRAFT_VERSION ? 0 : 1;
    setFurthestStep(Math.max(draft.furthestStep - shift, 0));
    setStep(Math.max(draft.step - shift, 0));
    setOfferedDraft(null);
  }

  function discardDraft() {
    clearDraft(draftKey);
    setOfferedDraft(null);
  }

  const today = getToday();
  const isDeath = issueType !== 'near-miss';
  const isPerinatal = issueType === 'perinatal';

  const earliestDateOfBirth = isPerinatal ? addDays(today, -MAX_PERINATAL_AGE_DAYS) : '';

  let age = '';
  if (dateOfBirth !== '' && issueType !== '') {
    age = isPerinatal
      ? `${daysBetween(dateOfBirth, today)} days`
      : `${yearsBetween(dateOfBirth, today)} years`;
  }

  function handleSettingChange(newSetting: Setting | '') {
    setSetting(newSetting);
    setLoggedAt('');
    if (newSetting !== 'facility' && issueType === 'near-miss') {
      setIssueType('');
    }
  }

  function handleIssueTypeChange(newIssueType: IssueType | '') {
    setIssueType(newIssueType);
    setGender('');
    setBirthOutcome('');
    setNearMiss(emptyNearMiss);
    if (
      newIssueType === 'perinatal' &&
      dateOfBirth !== '' &&
      dateOfBirth < addDays(today, -MAX_PERINATAL_AGE_DAYS)
    ) {
      setDateOfBirth('');
      setDateOfDeath('');
    }
    if (newIssueType === 'near-miss') {
      setCauseOfDeath('');
      handlePeriodChange('');
      setDateOfDeath('');
    }
  }

  function handleDateOfBirthChange(newDate: string) {
    setDateOfBirth(newDate);
    if (dateOfDeath !== '' && dateOfDeath < newDate) {
      setDateOfDeath('');
    }
  }

  function handlePeriodChange(newPeriod: string) {
    setPeriodOfDeath(newPeriod);
    setGestationWeeks('');
    setDaysPostpartum('');
  }

  function handleDateOfDeathChange(newDate: string) {
    setDateOfDeath(newDate);
    if (dateOfNotification !== '' && dateOfNotification < newDate) {
      setDateOfNotification('');
    }
  }

  function toggleFactor(factor: string) {
    setSelectedFactors((current) => toggleDelayChoice(current, factor));
  }

  function isStepComplete(index: number) {
    if (index === 0) {
      return (
        setting !== '' &&
        (loggedAt !== '' || loggedAtOptions.length === 0) &&
        issueType !== '' &&
        dateOfBirth !== '' &&
        (!isPerinatal || birthOutcome !== '')
      );
    }
    if (index === 1) {
      return delaysMissing(selectedFactors).length === 0 && !allNotApplicable(selectedFactors);
    }
    if (index === 2) {
      return (
        dateOfNotification !== '' &&
        (isDeath ? dateOfDeath !== '' : Object.keys(nearMissProblems(nearMiss, today)).length === 0)
      );
    }
    if (index === 3) {
      return delaysWithFactors(selectedFactors).every((item) => (recommendationTexts[item.delay] ?? '').trim() !== '');
    }
    return true;
  }

  function goToStep(index: number) {
    if (index <= furthestStep) {
      setStep(index);
      setShowErrors(false);
    }
  }

  function resetForm() {
    clearDraft(draftKey);
    setSearchParams({ step: '1' }, { replace: true });
    setFurthestStep(0);
    setSetting('');
    setLoggedAt('');
    setIssueType('');
    setDateOfBirth('');
    setGender('');
    setCauseOfDeath('');
    handlePeriodChange('');
    setDateOfDeath('');
    setDateOfNotification('');
    setSelectedFactors([]);
    setComments('');
    setBirthOutcome('');
    setNearMiss(emptyNearMiss);
    setRecommendationTexts({});
    setShowErrors(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isStepComplete(step)) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);

    if (step < lastStep) {
      const nextStep = step + 1;
      setStep(nextStep);
      setFurthestStep(Math.max(furthestStep, nextStep));
      return;
    }

    const issue: NewIssue = {
      setting,
      loggedAt,
      issueType,
      dateOfBirth,
      gender: isPerinatal ? gender : 'female',
      causeOfDeath,
      periodOfDeath,
      gestationWeeks,
      daysPostpartum,
      dateOfDeath,
      dateOfNotification,
      dateOfAudit: isDeath ? today : '',
      contributingFactors: realFactors(selectedFactors),
      comments,
      ...(isPerinatal ? { birthOutcome } : {}),
      ...(issueType === 'near-miss' ? { nearMiss: { ...nearMiss, clinicalSummary: nearMiss.clinicalSummary.trim() } } : {}),
    };
    // One recommendation for each level of delay with factors; none for a level that is Not applicable.
    // The chair fills in the rest at the review.
    const recommendations: DraftRecommendation[] = delaysWithFactors(selectedFactors).map((item) => ({
      gap: item.gap,
      text: (recommendationTexts[item.delay] ?? '').trim(),
      classification: '',
      level: '',
      responsiblePersonId: '',
      dateOfCompletion: '',
    }));
    setSaving(true);
    try {
      await createIssueWithRecommendations({ ...issue, loggedById: currentUser?.id }, recommendations);
      showToast(`Issue logged. It goes to the facility MPDSR chair for review before the recommendations are sent out.`);
      resetForm();
      navigate('/mpdsr');
    } catch (error) {
      showToast(`Couldn't save the issue. ${reasonOf(error)}`, 'error');
    } finally {
      setSaving(false);
    }
  }

  const reviewItems = [
    { label: 'Setting', value: labels[setting] ?? '—' },
    { label: 'Logged at', value: loggedAt || '—' },
    { label: 'Issue type', value: labels[issueType] ?? '—' },
    { label: 'Person recorded', value: isPerinatal ? 'Child' : 'Mother' },
    { label: 'Date of birth', value: dateOfBirth || '—' },
    { label: 'Age', value: age || '—' },
    { label: 'Gender', value: isPerinatal ? labels[gender] ?? '—' : 'Female' },
    ...(isPerinatal ? [{ label: 'Birth outcome', value: birthOutcome ? birthOutcomeLabels[birthOutcome] : '—' }] : []),
    ...(issueType === 'near-miss'
      ? [
          { label: 'Date of complication', value: nearMiss.dateOfComplication || '—' },
          { label: 'Period of complication', value: labels[nearMiss.periodOfComplication] ?? '—' },
          { label: 'Date of admission', value: nearMiss.dateOfAdmission || '—' },
          { label: 'Date of discharge', value: nearMiss.dateOfDischarge || 'Not yet' },
          { label: 'Parity', value: nearMiss.parity || '—' },
          { label: 'Gestation at complication', value: nearMiss.gestationWeeks ? `${nearMiss.gestationWeeks} weeks` : '—' },
          { label: 'Clinical summary', value: nearMiss.clinicalSummary.trim() || '—' },
        ]
      : []),
    { label: 'Cause of death', value: isDeath ? causeOfDeath || '—' : 'n/a' },
    {
      label: 'Contributing factors',
      value:
        delayGaps(selectedFactors)
          .map((item) => (item.notApplicable ? `${item.delay} delay: Not applicable` : item.gap))
          .filter(Boolean)
          .join('; ') || '—',
    },
    { label: 'Period of death', value: isDeath ? labels[periodOfDeath] ?? '—' : 'n/a' },
    { label: 'Date of death', value: isDeath ? dateOfDeath || '—' : 'n/a' },
    { label: 'Date of notification', value: dateOfNotification || '—' },
    { label: 'Comments', value: comments || '—' },
    { label: 'Recommendations', value: delaysWithFactors(selectedFactors).length },
  ];

  // The running summary beside the form: only what has been filled in so far.
  const notInSummary = ['Setting', 'Logged at', 'Person recorded', 'Date of birth', 'Comments', 'Clinical summary', 'Recommendations'];
  const summaryItems = reviewItems.filter(
    (item) => !notInSummary.includes(item.label) && item.value !== '—' && item.value !== 'n/a' && item.value !== '' && !(item.label === 'Gender' && issueType === ''),
  );
  const placeLine = [subCounty, county].filter(Boolean).join(', ');

  return (
    <div className="page log-issue">
      <div className="page-header">
        <div>
          <h1>Log issue</h1>
          <p className="page-subtitle">One form logs the issue and its recommendations.</p>
        </div>
      </div>

      {loggedAt !== '' && (
        <p className="log-issue__place">
          <LocationIcon size={16} aria-hidden="true" />
          <span>
            Logging at <strong>{loggedAt}</strong>
            {placeLine && ` · ${placeLine}`}
          </span>
          {!placeFixed && step > 0 && (
            <Button kind="ghost" size="sm" onClick={() => goToStep(0)}>
              Change
            </Button>
          )}
        </p>
      )}

      {phone && (
        <div className="log-issue__phone-steps" aria-label={`Step ${step + 1} of ${steps.length}`}>
          <p>
            Step {step + 1} of {steps.length} · <strong>{steps[step]}</strong>
          </p>
          <div className="log-issue__phone-bar">
            <span style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
          </div>
        </div>
      )}

      <div className="log-issue__layout">
      {!phone && (
        <nav className="log-issue__nav" aria-label="Steps">
          <ol>
            {steps.map((label, index) => {
              const done = index < step || (index < furthestStep && isStepComplete(index));
              const className = [
                'log-issue__nav-step',
                index === step ? 'log-issue__nav-step--here' : '',
                done && index !== step ? 'log-issue__nav-step--done' : '',
              ].join(' ').trim();
              return (
                <li key={label}>
                  <button
                    type="button"
                    className={className}
                    aria-current={index === step ? 'step' : undefined}
                    disabled={index > furthestStep}
                    onClick={() => goToStep(index)}
                  >
                    <span className="log-issue__nav-marker" aria-hidden="true">
                      {done && index !== step ? <Checkmark size={14} /> : index + 1}
                    </span>
                    {label}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      <form className="log-issue__form" onSubmit={handleSubmit} noValidate={step === 3}>
        {offeredDraft && (
          <div className="form-block">
            <InlineNotification
              kind="info"
              lowContrast
              hideCloseButton
              title="You have an unfinished issue"
              subtitle={`Saved ${new Date(offeredDraft.savedAt).toLocaleString()}. Continue where you left off, or start again.`}
            />
            <div className="form-actions">
              <Button kind="tertiary" size="sm" onClick={() => continueDraft(offeredDraft)}>
                Continue draft
              </Button>
              <Button kind="ghost" size="sm" onClick={discardDraft}>
                Start again
              </Button>
            </div>
          </div>
        )}
        <section className="form-card log-issue__card" aria-labelledby="stepTitle">
          <h2 id="stepTitle" className="form-section-title">
            {step + 1}. {steps[step]}
          </h2>

          {step === 0 && (
            <>
              {!placeFixed && (
                <div className="log-issue__where">
                  <LocationFields
                    setting={setting}
                    loggedAt={loggedAt}
                    loggedAtOptions={loggedAtOptions}
                    subCounty={subCounty}
                    county={county}
                    onSettingChange={handleSettingChange}
                    onLoggedAtChange={setLoggedAt}
                    settingLocked={roleSetting !== ''}
                    loggedAtLocked={onlyPlace !== ''}
                  />
                </div>
              )}
              <CaseFields
                setting={setting}
                issueType={issueType}
                onIssueTypeChange={handleIssueTypeChange}
                showErrors={showErrors}
              />
              <PersonFields
                issueType={issueType}
                dateOfBirth={dateOfBirth}
                age={age}
                gender={gender}
                today={today}
                earliestDateOfBirth={earliestDateOfBirth}
                showErrors={showErrors}
                onDateOfBirthChange={handleDateOfBirthChange}
                onGenderChange={setGender}
              />
              {isPerinatal && (
                <BirthOutcomeField birthOutcome={birthOutcome} showErrors={showErrors} onChange={setBirthOutcome} />
              )}
            </>
          )}

          {step === 1 && (
            <>
              <CauseFields
                isDeath={isDeath}
                causeOfDeath={causeOfDeath}
                causeOptions={causeOptions}
                onCauseOfDeathChange={setCauseOfDeath}
                loading={causesData.loading}
                loadFailed={causesData.failed}
              />
              <ContributingFactors
                delayLevels={delayData.data}
                loading={delayData.loading}
                loadFailed={delayData.failed}
                showErrors={showErrors}
                selectedFactors={selectedFactors}
                onToggleFactor={toggleFactor}
              />
              <CommentsField comments={comments} onCommentsChange={setComments} />
            </>
          )}

          {step === 2 && (
            <>
              {isDeath ? (
                <PeriodDetailFields
                  periodOfDeath={periodOfDeath}
                  gestationWeeks={gestationWeeks}
                  daysPostpartum={daysPostpartum}
                  onPeriodOfDeathChange={handlePeriodChange}
                  onGestationWeeksChange={setGestationWeeks}
                  onDaysPostpartumChange={setDaysPostpartum}
                />
              ) : (
                <NearMissFields
                  info={nearMiss}
                  today={today}
                  showErrors={showErrors}
                  onChange={(changes) => setNearMiss((current) => ({ ...current, ...changes }))}
                />
              )}
              <DateFields
                isDeath={isDeath}
                dateOfBirth={dateOfBirth}
                dateOfDeath={dateOfDeath}
                dateOfNotification={dateOfNotification}
                today={today}
                showErrors={showErrors}
                onDateOfDeathChange={handleDateOfDeathChange}
                onDateOfNotificationChange={setDateOfNotification}
              />
              <DuplicateWarning matches={duplicates} />
            </>
          )}

          {step === 3 && (
            <RecommendationsStep
              selectedFactors={selectedFactors}
              texts={recommendationTexts}
              showErrors={showErrors}
              onTextChange={(delay, text) => setRecommendationTexts((current) => ({ ...current, [delay]: text }))}
            />
          )}

          {step === 4 && (
            <>
              <DuplicateWarning matches={duplicates} />
              <ReviewStep items={reviewItems} recommendationCount={delayLevels.length} />
            </>
          )}
        </section>

        <div className="log-issue__actions">
          <BackButton inline />
          <div className="form-actions">
            <Button kind="ghost" onClick={resetForm}>
              Clear form
            </Button>
            <BusyButton busy={saving} busyText="Saving…" type="submit" disabled={saving}>{step === lastStep ? 'Submit issue' : 'Continue'}</BusyButton>
          </div>
        </div>
      </form>

      {!phone && (
        <aside className="log-issue__summary" aria-label="So far">
          <h2>So far</h2>
          {summaryItems.length === 0 ? (
            <p className="log-issue__summary-empty">What you enter shows here.</p>
          ) : (
            <dl>
              {summaryItems.map((item) => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>
                    {item.label === 'Contributing factors'
                      ? String(item.value)
                          .split('; ')
                          .map((line) => <span key={line} className="log-issue__summary-line">{line}</span>)
                      : item.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {delaysWithFactors(selectedFactors).length > 0 && (
            <p className="log-issue__summary-note">
              {delaysWithFactors(selectedFactors).length} {delaysWithFactors(selectedFactors).length === 1 ? 'recommendation' : 'recommendations'} to write
            </p>
          )}
        </aside>
      )}
      </div>
    </div>
  );
}

export default LogIssuePage;
