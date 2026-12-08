import { useEffect } from 'react';

// MPDSR keeps its full computer layout on a phone: the page is laid out this wide and the
// phone scales it down to fit the screen. Computers ignore this setting, so they are unchanged.
export const DESKTOP_WIDTH = 1280;

export function useDesktopViewport(width = DESKTOP_WIDTH) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) return;
    const before = meta.content;
    meta.content = `width=${width}`;
    // Leaving MPDSR puts back the normal phone setting for the rest of the app.
    return () => {
      meta.content = before;
    };
  }, [width]);
}
