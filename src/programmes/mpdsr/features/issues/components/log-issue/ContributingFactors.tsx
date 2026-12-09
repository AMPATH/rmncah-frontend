import { Checkbox, InlineLoading, InlineNotification } from '@carbon/react';
import type { DelayLevel } from '../../constants/delayFactors';
import { NOT_APPLICABLE, allNotApplicable, delayGaps, delaysMissing, notApplicableValue } from '../../utils/delayRecommendations';
import './ContributingFactors.scss';

interface ContributingFactorsProps {
  delayLevels: DelayLevel[];
  selectedFactors: string[];
  showErrors: boolean;
  onToggleFactor: (factor: string) => void;
  // The factors come from the backend: still loading, or it could not be reached.
  loading?: boolean;
  loadFailed?: boolean;
  // Not applicable can't be changed here (the issue edit page): it is changed at the review.
  lockNotApplicable?: boolean;
}

function ContributingFactors({
  delayLevels,
  selectedFactors,
  showErrors,
  onToggleFactor,
  loading = false,
  loadFailed = false,
  lockNotApplicable = false,
}: ContributingFactorsProps) {
  const missing = delaysMissing(selectedFactors);
  const gaps = delayGaps(selectedFactors);
  // At least one level must have factors, so the last level can't be made Not applicable too.
  const lastLevelLeft = (delay: string) => gaps.every((item) => item.delay === delay || item.notApplicable);

  return (
    <div className="contributing-factors">
      <p className="contributing-factors__label">Contributing factors by level of delay</p>
      <p className="field-hint">
        For each level of delay, tick its factors or choose Not applicable. At least one level must have factors.
        Each level with factors gets its own recommendation; a level that is Not applicable gets none.
      </p>

      {loading && <InlineLoading description="Loading contributing factors..." />}
      {loadFailed && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title="Couldn't load the contributing factors"
          subtitle="Check that the backend is running and that your account has an MPDSR role, then reload the page."
        />
      )}

      <div className="contributing-factors__groups">
        {delayLevels.map((level) => (
          <fieldset className="contributing-factors__group" key={level.id}>
            <legend className="contributing-factors__legend">
              {level.id} delay · {level.title}
            </legend>
            <Checkbox
              id={`factor-${level.id}-not-applicable`}
              className="contributing-factors__not-applicable"
              labelText={NOT_APPLICABLE}
              checked={gaps.find((item) => item.delay === level.id)?.notApplicable ?? false}
              disabled={
                lockNotApplicable ||
                (!(gaps.find((item) => item.delay === level.id)?.notApplicable ?? false) && lastLevelLeft(level.id))
              }
              onChange={() => onToggleFactor(notApplicableValue(level.id))}
            />
            {level.factors
              .filter((factor) => factor.toLowerCase() !== NOT_APPLICABLE.toLowerCase())
              .map((factor) => {
                const value = `${level.id} delay: ${factor}`;
                return (
                  <Checkbox
                    key={value}
                    id={`factor-${level.id}-${factor}`}
                    labelText={factor}
                    checked={selectedFactors.includes(value)}
                    disabled={lockNotApplicable && (gaps.find((item) => item.delay === level.id)?.notApplicable ?? false)}
                    onChange={() => onToggleFactor(value)}
                  />
                );
              })}
          </fieldset>
        ))}
      </div>

      {showErrors && missing.length > 0 && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title="Tick factors or choose Not applicable for each level of delay"
          subtitle={`Nothing chosen yet for: ${missing.map((delay) => `${delay} delay`).join(', ')}.`}
        />
      )}
      {showErrors && allNotApplicable(selectedFactors) && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title="Tick factors for at least one level of delay"
          subtitle="Every level is Not applicable. At least one level needs its contributing factors."
        />
      )}
    </div>
  );
}

export default ContributingFactors;
