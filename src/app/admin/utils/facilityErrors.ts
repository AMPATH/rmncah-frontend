import { AuthError } from '../../auth/services/authApi';

export type FacilityField = 'name' | 'mflCode' | 'countyId' | 'subCountyId' | 'level' | 'type' | 'ownership';

// Which field a backend error is about, so it shows beside that field:
// a 409 is a taken MFL code; a 400 names the field first ("mflCode must be…").
export function fieldOfError(error: unknown): FacilityField | null {
  if (!(error instanceof AuthError)) return null;
  if (error.status === 409) return 'mflCode';
  if (error.status !== 400) return null;
  const message = error.message.toLowerCase();
  if (message.includes('mfl')) return 'mflCode';
  if (message.includes('sub-county') || message.includes('subcounty')) return 'subCountyId';
  const fields: FacilityField[] = ['name', 'level', 'type', 'ownership'];
  return fields.find((field) => message.startsWith(field.toLowerCase())) ?? null;
}

