export const UNREACHABLE_MESSAGE = "Can't reach the server. Check your connection and try again.";

// A gateway error (502, 503, 504), or a 500 with no JSON reply, means the request never got to
// the backend: the dev proxy answers 500 with an empty body when the backend isn't running.
// The backend itself always replies with JSON.
export function serverUnreachable(status: number, gotJson: boolean) {
  return status === 502 || status === 503 || status === 504 || (status === 500 && !gotJson);
}
