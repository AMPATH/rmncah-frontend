// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { useDesktopViewport } from './useDesktopViewport';

function Probe() {
  useDesktopViewport();
  return null;
}

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
});

describe('useDesktopViewport', () => {
  it('lays MPDSR out at computer width, and restores the phone setting on leaving', () => {
    document.head.innerHTML = '<meta name="viewport" content="width=device-width, initial-scale=1.0">';
    const meta = document.querySelector('meta[name="viewport"]') as HTMLMetaElement;

    const { unmount } = render(<Probe />);
    expect(meta.content).toBe('width=1280');

    unmount();
    expect(meta.content).toBe('width=device-width, initial-scale=1.0');
  });
});
