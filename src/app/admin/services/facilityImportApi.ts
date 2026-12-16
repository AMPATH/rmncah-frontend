import { backendDownload, backendRequest } from '../../auth/services/authApi';

// One workbook with Facilities and Community Units sheets: checked first (preview), saved only on confirm.
// Every call needs platform.facilities.import.

export type ImportStatus = 'CREATE' | 'SKIP' | 'CONFLICT';

export interface ImportIssue {
  sheet: string;
  row: number;
  field: string;
  message: string;
}

export interface ImportFacilityRow {
  row: number;
  countyCode: string;
  subCountyCode: string;
  name: string;
  mflCode: string;
  level: string;
  type: string | null;
  ownership: string | null;
  isActive: boolean;
  status?: ImportStatus;
}

export interface ImportUnitRow {
  row: number;
  facilityMflCode: string;
  name: string;
  code: string | null;
  isActive: boolean;
  status?: ImportStatus;
}

export interface StatusCounts {
  total: number;
  create: number;
  skip: number;
  conflicts: number;
}

export interface ImportPreview {
  fingerprint: string;
  summary: { facilities: StatusCounts; communityUnits: StatusCounts; errors: number };
  errors: ImportIssue[];
  facilities: ImportFacilityRow[];
  communityUnits: ImportUnitRow[];
  canConfirm: boolean;
}

interface Done {
  created: number;
  skipped: number;
  conflicts: number;
}

export interface ImportResult {
  message: string;
  summary: { facilities: Done; communityUnits: Done };
}

export const MAX_WORKBOOK_BYTES = 10 * 1024 * 1024;
export const TEMPLATE_NAME = 'rmncah-facilities-import-template.xlsx';

// Why a workbook can't be sent, before asking the server: wrong type or too big.
export function workbookProblem(file: File): string {
  if (!file.name.toLowerCase().endsWith('.xlsx')) return 'Choose an Excel .xlsx workbook.';
  if (file.size > MAX_WORKBOOK_BYTES) return 'The workbook is larger than 10 MB.';
  return '';
}

export const downloadTemplate = () => backendDownload('/facilities-import/template');

function formWith(file: File, fingerprint?: string) {
  const form = new FormData();
  form.append('file', file);
  if (fingerprint) form.append('fingerprint', fingerprint);
  return form;
}

export async function previewImport(file: File) {
  const reply = await backendRequest<ImportPreview>('/facilities-import/preview', { method: 'POST', body: formWith(file) });
  return reply.data;
}

// Sends the same file with the preview's fingerprint, so only the workbook that was checked is saved.
export async function confirmImport(file: File, fingerprint: string) {
  const reply = await backendRequest<ImportResult>('/facilities-import/confirm', { method: 'POST', body: formWith(file, fingerprint) });
  return reply.data;
}

// Past imports, from the audit log (needs platform.audit_logs.read).
export interface PastImport {
  id: string;
  createdAt: string;
  actor: { firstName: string; lastName: string } | null;
  afterValues: { facilities?: Done; communityUnits?: Done } | null;
}

export async function listPastImports(): Promise<PastImport[]> {
  const query = new URLSearchParams({ entityType: 'FACILITIES_COMMUNITY_UNITS_IMPORT', page: '1', limit: '20' });
  const reply = await backendRequest<{ items: PastImport[] }>(`/audit?${query}`);
  return reply.data?.items ?? [];
}

// Why a row won't be imported: the backend's own message when it gave one, otherwise what its status means.
export function reasonFor(sheet: string, row: { row: number; status?: ImportStatus }, issues: ImportIssue[]): string {
  const own = issues.filter((issue) => issue.sheet === sheet && issue.row === row.row).map((issue) => issue.message);
  if (own.length > 0) return own.join(' ');
  if (row.status === 'CONFLICT') return 'Already in the system with different details. It will not be changed.';
  if (row.status === 'SKIP') return 'Already in the system with the same details.';
  return '';
}

// Every problem to fix: the backend's messages, plus conflicting rows it gave no message for.
export function problemRows(preview: ImportPreview): ImportIssue[] {
  const rows = [...preview.errors];
  const seen = new Set(preview.errors.map((issue) => `${issue.sheet}:${issue.row}`));
  for (const row of preview.facilities) {
    if (row.status === 'CONFLICT' && !seen.has(`Facilities:${row.row}`)) {
      rows.push({ sheet: 'Facilities', row: row.row, field: 'MFL Code', message: `MFL ${row.mflCode} is already in the system with different details.` });
    }
  }
  for (const row of preview.communityUnits) {
    if (row.status === 'CONFLICT' && !seen.has(`Community Units:${row.row}`)) {
      rows.push({ sheet: 'Community Units', row: row.row, field: 'Community Unit Name', message: `"${row.name}" is already in the system with different details.` });
    }
  }
  const sheetOrder = (sheet: string) => (sheet === 'Facilities' ? 0 : 1);
  return rows.sort((a, b) => sheetOrder(a.sheet) - sheetOrder(b.sheet) || a.row - b.row);
}

// The problems as a CSV file, for fixing the workbook.
export function problemsCsv(preview: ImportPreview): string {
  const lines = [['Sheet', 'Row', 'Column', 'Problem'], ...problemRows(preview).map((issue) => [issue.sheet, String(issue.row), issue.field, issue.message])];
  const cell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  return lines.map((line) => line.map(cell).join(',')).join('\n');
}

// Hands a file to the browser to save.
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
