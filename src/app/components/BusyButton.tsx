import { Button, InlineLoading } from '@carbon/react';
import type { ComponentProps } from 'react';
import './BusyButton.scss';

type BusyButtonProps = ComponentProps<typeof Button> & {
  // While true, the button gives way to a spinner with this text, so it can't be pressed twice.
  busy: boolean;
  busyText: string;
};

// A button that shows Carbon's loading spinner in its place while its action runs.
function BusyButton({ busy, busyText, ...button }: BusyButtonProps) {
  if (busy) {
    return <InlineLoading className="busy-button" description={busyText} status="active" aria-live="assertive" />;
  }
  return <Button {...button} />;
}

export default BusyButton;
