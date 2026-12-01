// Where Back or Cancel on an account page should go: the page that opened it (passed as
// { from } in the navigation state), or the welcome page. Only paths inside the app are used.
export function backPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}
