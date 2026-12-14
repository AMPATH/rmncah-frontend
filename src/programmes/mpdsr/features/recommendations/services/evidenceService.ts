import { getBackendEvidence } from './backendRecommendationService';

export interface EvidenceFile {
  id: string;
  code: string;
  fileName: string;
  type: string;
  size: number;
  at: string;
  byUserId: string;
  // The uploader's name, from the backend.
  byName?: string;
  // The backend gives a download link on request, by this ID.
  backendId: string;
}

export const EVIDENCE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
// The backend keeps evidence as files of up to 10 MB.
export const MAX_EVIDENCE_MB = 10;
export const MAX_EVIDENCE_BYTES = MAX_EVIDENCE_MB * 1024 * 1024;

export function evidenceProblem(file: File): string {
  if (!EVIDENCE_TYPES.includes(file.type)) {
    return 'Choose a PDF, JPG or PNG file.';
  }
  if (file.size > MAX_EVIDENCE_BYTES) {
    return `The file is larger than ${MAX_EVIDENCE_MB} MB. Choose a smaller file or a photo at lower quality.`;
  }
  return '';
}

export function fileSizeText(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Evidence comes with the "done" submissions.
export function getEvidence(code: string): Promise<EvidenceFile[]> {
  return getBackendEvidence(code);
}

// Files a browser can show in a tab. Anything else (Word, Excel, zip…) is downloaded instead.
const viewableTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'text/plain'];

export function opensInBrowser(type: string): boolean {
  return viewableTypes.includes(type.toLowerCase());
}
