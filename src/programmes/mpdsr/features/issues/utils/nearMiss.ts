import type { NearMissInfo } from '../types/nearMiss.types';

export type NearMissField = keyof NearMissInfo;

const wholeNumber = (text: string) => text.trim() !== '' && Number.isInteger(Number(text));

// What is wrong with the near-miss details, field by field; empty when they can be saved.
// The limits match the backend: parity 0 to 20, gestation 1 to 45 weeks.
export function nearMissProblems(info: NearMissInfo, today: string): Partial<Record<NearMissField, string>> {
  const problems: Partial<Record<NearMissField, string>> = {};

  if (info.dateOfComplication === '') problems.dateOfComplication = 'Enter the date of the complication';
  else if (info.dateOfComplication > today) problems.dateOfComplication = 'The date cannot be in the future';

  if (info.dateOfAdmission === '') problems.dateOfAdmission = 'Enter the date of admission';
  else if (info.dateOfAdmission > today) problems.dateOfAdmission = 'The date cannot be in the future';

  if (info.dateOfDischarge !== '') {
    if (info.dateOfDischarge > today) problems.dateOfDischarge = 'The date cannot be in the future';
    else if (info.dateOfAdmission !== '' && info.dateOfDischarge < info.dateOfAdmission) {
      problems.dateOfDischarge = 'Discharge cannot be before admission';
    }
  }

  if (info.periodOfComplication === '') problems.periodOfComplication = 'Select when the complication happened';

  if (!wholeNumber(info.parity) || Number(info.parity) < 0 || Number(info.parity) > 20) {
    problems.parity = 'Enter a whole number from 0 to 20';
  }

  if (info.gestationWeeks.trim() !== '') {
    const weeks = Number(info.gestationWeeks);
    if (!wholeNumber(info.gestationWeeks) || weeks < 1 || weeks > 45) problems.gestationWeeks = 'Enter whole weeks from 1 to 45';
  }

  if (info.clinicalSummary.trim() === '') problems.clinicalSummary = 'Describe what happened';

  return problems;
}
