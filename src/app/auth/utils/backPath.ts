// Where Back or Cancel on an account page should go: the page that opened it (passed as
// { from } in the navigation state), or the welcome page. Only paths inside the app are used.
export function backPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

// The words on the back link for that page: "Back to MPDSR", "Back to Administration" or "Back to programmes".
export function backLabel(path: string): string {
  if (path.startsWith('/mpdsr')) return 'Back to MPDSR';
  if (path.startsWith('/platform')) return 'Back to Administration';
  return 'Back to programmes';
}
