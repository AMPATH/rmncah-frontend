import { placesAbove } from '../../../auth/locations';
import type { Location } from '../../../auth/locations';

// The county a place belongs to, for example the county of the facility where an issue was logged.
export function countyOfPlace(place: string, locations: Location[]): string {
  const own = locations.find((location) => location.name === place);
  if (own?.type === 'county') return own.name;
  return placesAbove(place, locations).find((location) => location.type === 'county')?.name ?? '';
}
