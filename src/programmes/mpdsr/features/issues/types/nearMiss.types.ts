// Details MPDSR asks for so that a case can be sent to the backend.

export type BirthOutcome = 'stillbirth' | 'live-birth' | 'unknown';

export const birthOutcomeLabels: Record<BirthOutcome, string> = {
  stillbirth: 'Stillbirth',
  'live-birth': 'Live birth',
  unknown: 'Unknown',
};

// A near miss: the mother survived a severe complication. Dates are yyyy-mm-dd; numbers are
// kept as typed and checked by nearMissProblems.
export interface NearMissInfo {
  dateOfComplication: string;
  dateOfAdmission: string;
  // Optional: she may still be admitted.
  dateOfDischarge: string;
  periodOfComplication: string;
  parity: string;
  // Optional.
  gestationWeeks: string;
  clinicalSummary: string;
}

export const emptyNearMiss: NearMissInfo = {
  dateOfComplication: '',
  dateOfAdmission: '',
  dateOfDischarge: '',
  periodOfComplication: '',
  parity: '',
  gestationWeeks: '',
  clinicalSummary: '',
};
