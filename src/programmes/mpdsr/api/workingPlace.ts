// The place the person is working at, as the backend's organisation assignment ID. MPDSR's
// calls send it as x-organization-assignment-id, and the backend answers for that place.
// Empty for someone with no MPDSR role.
let workingPlaceId = '';

export function getWorkingPlaceId(): string {
  return workingPlaceId;
}

export function setWorkingPlaceId(id: string): void {
  workingPlaceId = id;
}
