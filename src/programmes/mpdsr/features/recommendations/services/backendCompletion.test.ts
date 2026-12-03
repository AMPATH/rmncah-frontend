import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoredRecommendation } from '../../issues/services/issueService';

vi.mock('../../../api/backendApi', () => ({
  server: { upload: vi.fn(), post: vi.fn(), get: vi.fn(), getAll: vi.fn() },
}));
vi.mock('../../../auth/backendLocations', () => ({ getBackendPlaceTree: vi.fn(async () => ({ locations: [] })) }));
vi.mock('../../issues/services/backendAssignmentService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../issues/services/backendAssignmentService')>()),
  targetPlace: () => ({ facilityId: 'f1' }),
}));

import { server } from '../../../api/backendApi';
import type { BackendSubmission } from './backendRecommendationService';
import {
  decideBackendCompletion,
  evidenceDownloadUrl,
  evidenceOf,
  reassignBackendRecommendation,
  submitBackendCompletion,
} from './backendRecommendationService';

const mocked = vi.mocked(server);
const recommendation = (backend: StoredRecommendation['backend']) => ({ code: 'X-R1', backend }) as StoredRecommendation;

beforeEach(() => vi.resetAllMocks());

describe('marking backend work as done', () => {
  it('sends the summary and the evidence file as a form to the assignment', async () => {
    const file = new File(['%PDF-1.4'], 'minutes.pdf', { type: 'application/pdf' });
    await submitBackendCompletion(recommendation({ recommendationId: 'r1', assignmentId: 'a1' }), '  Trained all 12 nurses  ', file);
    const [path, form] = mocked.upload.mock.calls[0];
    expect(path).toBe('/recommendations/assignments/a1/completion-submissions');
    expect(form.get('completionSummary')).toBe('Trained all 12 nurses');
    expect((form.get('files') as File).name).toBe('minutes.pdf');
  });

  it('sends no file when there is no evidence', async () => {
    await submitBackendCompletion(recommendation({ recommendationId: 'r1', assignmentId: 'a1' }), 'Trained all 12 nurses', null);
    expect(mocked.upload.mock.calls[0][1].has('files')).toBe(false);
  });

  it('asks for a longer summary before sending', async () => {
    await expect(submitBackendCompletion(recommendation({ recommendationId: 'r1', assignmentId: 'a1' }), 'Done', null)).rejects.toThrow(
      'at least 10 characters',
    );
    expect(mocked.upload).not.toHaveBeenCalled();
  });
});

describe("the Chair's decision on backend work", () => {
  it('verifies the waiting submission on approval', async () => {
    await decideBackendCompletion(recommendation({ recommendationId: 'r1', pendingSubmissionId: 's1' }), 'approve', '');
    expect(mocked.post).toHaveBeenCalledWith('/recommendations/completion-submissions/s1/verify', { decision: 'VERIFY' });
  });

  it('returns it with the reason on rejection', async () => {
    await decideBackendCompletion(recommendation({ recommendationId: 'r1', pendingSubmissionId: 's1' }), 'reject', ' Attach the register ');
    expect(mocked.post).toHaveBeenCalledWith('/recommendations/completion-submissions/s1/verify', {
      decision: 'RETURN',
      remarks: 'Attach the register',
    });
  });

  it('says so when nothing is waiting', async () => {
    await expect(decideBackendCompletion(recommendation({ recommendationId: 'r1' }), 'approve', '')).rejects.toThrow('no completed work');
  });
});

describe('evidence sent with backend work', () => {
  const submission = (id: string, files: string[]) =>
    ({
      id,
      submittedBy: 'u1',
      evidence: files.map((name, index) => ({
        id: `${id}-e${index}`,
        originalFilename: name,
        contentType: 'application/pdf',
        sizeBytes: 2048,
        uploadedAt: '2026-12-01T10:00:00Z',
      })),
    }) as BackendSubmission;

  it('lists the files of every submission, with who sent them', () => {
    const files = evidenceOf('X-R1', [submission('s1', ['first.pdf']), submission('s2', ['second.pdf'])], 'Test Holder 01');
    expect(files.map((file) => file.fileName)).toEqual(['first.pdf', 'second.pdf']);
    expect(files[0]).toMatchObject({ code: 'X-R1', size: 2048, byName: 'Test Holder 01', backendId: 's1-e0' });
  });

  it('asks the backend for a download link when a file is opened', async () => {
    mocked.get.mockResolvedValueOnce({ downloadUrl: 'https://files.test/first.pdf' });
    await expect(evidenceDownloadUrl('s1-e0')).resolves.toBe('https://files.test/first.pdf');
    expect(mocked.get).toHaveBeenCalledWith('/recommendations/completion-evidence/s1-e0/download-url');
  });
});

describe('reassigning overdue backend work', () => {
  it('sends the new person, level, place, date and reason to the assignment', async () => {
    mocked.get.mockResolvedValueOnce({ id: 'c1' });
    const overdue = { ...recommendation({ recommendationId: 'r1', assignmentId: 'a1' }), issueId: 'c1' } as StoredRecommendation;
    await reassignBackendRecommendation(overdue, 'facility', 'u9', '2026-12-20', 'Holder on leave');
    expect(mocked.get).toHaveBeenCalledWith('/cases/c1');
    expect(mocked.post).toHaveBeenCalledWith('/recommendations/assignments/a1/reassign', {
      targetLevel: 'FACILITY',
      facilityId: 'f1',
      responsibleUserId: 'u9',
      reason: 'Holder on leave',
      dueDate: '2026-12-20',
    });
  });

  it('refuses work that has no assignment', async () => {
    await expect(reassignBackendRecommendation(recommendation({ recommendationId: 'r1' }), 'facility', 'u9', '2026-12-20', 'x')).rejects.toThrow(
      'no assignment',
    );
  });
});
