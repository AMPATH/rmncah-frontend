import { Button, InlineNotification } from '@carbon/react';

// Shown when MPDSR's data can't be loaded. With onRetry, offers to load it again.
function ApiErrorNotice({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="form-block">
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        title="Can't reach the server"
        subtitle="Please check your internet connection and try again."
      />
      {onRetry && (
        <Button kind="ghost" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export default ApiErrorNotice;
