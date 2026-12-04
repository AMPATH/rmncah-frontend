import { Button, InlineNotification } from '@carbon/react';
import { problemOf } from '../../utils/problems';

// Shown when MPDSR's data can't be loaded: says why, from the error. With onRetry, offers to load it again.
function ApiErrorNotice({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  const problem = problemOf(error);
  return (
    <div className="form-block">
      <InlineNotification kind="error" lowContrast hideCloseButton title={problem.title} subtitle={problem.detail} />
      {onRetry && (
        <Button kind="ghost" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export default ApiErrorNotice;
