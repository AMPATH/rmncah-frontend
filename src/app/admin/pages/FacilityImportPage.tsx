import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Button,
  DataTableSkeleton,
  FileUploaderDropContainer,
  InlineLoading,
  InlineNotification,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
} from '@carbon/react';
import { Checkmark, Download } from '@carbon/icons-react';
import { useAuth } from '../../auth/hooks/useAuth';
import { hasPlatformPermission } from '../../auth/utils/programmeAccess';
import {
  confirmImport,
  downloadTemplate,
  listPastImports,
  previewImport,
  problemRows,
  problemsCsv,
  reasonFor,
  saveFile,
  TEMPLATE_NAME,
  workbookProblem,
  type ImportPreview,
  type ImportResult,
  type ImportStatus,
} from '../services/facilityImportApi';
import { messageOf } from '../hooks/useAsync';
import { useKeyedAsync } from '../hooks/useKeyedAsync';
import FacilityTabs from '../components/FacilityTabs';
import BusyButton from '../../components/BusyButton';
import '../facilities.scss';

type Stage = 'upload' | 'preview' | 'done';

const stepNames = ['Get the template', 'Upload workbook', 'Check the preview', 'Import done'];

const statusTags: Record<ImportStatus, { label: string; type: 'blue' | 'gray' | 'red' }> = {
  CREATE: { label: 'New', type: 'blue' },
  SKIP: { label: 'Already there', type: 'gray' },
  CONFLICT: { label: 'Conflict', type: 'red' },
};

function Steps({ current }: { current: number }) {
  return (
    <ol className="import-steps" aria-label="Import steps">
      {stepNames.map((name, index) => {
        const done = index < current;
        return (
          <li key={name} className={done ? 'import-steps__step--done' : index === current ? 'import-steps__step--here' : ''}>
            <span className="import-steps__marker" aria-hidden="true">
              {done ? <Checkmark size={14} /> : index + 1}
            </span>
            {name}
            <span className="cds--visually-hidden">{done ? ', done' : index === current ? ', current step' : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Counts({ title, items }: { title: string; items: { label: string; value: number; tone?: string }[] }) {
  return (
    <section className="import-counts" aria-label={title}>
      <h3>{title}</h3>
      <dl>
        {items.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd className={item.tone ? `import-counts__value--${item.tone}` : undefined}>{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function when(iso: string) {
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

// Bulk import: download the template, upload one workbook, check the backend's preview, then confirm.
// Nothing is saved until "Import" is pressed, and it is turned off while there are problems or conflicts.
function FacilityImportPage() {
  const navigate = useNavigate();
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  const canImport = hasPlatformPermission(user, 'platform.facilities.import');
  const canSeeHistory = hasPlatformPermission(user, 'platform.audit_logs.read');

  const [stage, setStage] = useState<Stage>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [sheet, setSheet] = useState<'facilities' | 'units'>('facilities');
  const [busy, setBusy] = useState<'' | 'template' | 'checking' | 'importing'>('');
  const [error, setError] = useState('');
  const history = useKeyedAsync(`history:${stage}`, () => (canSeeHistory ? listPastImports() : Promise.resolve([])), []);

  async function getTemplate() {
    setBusy('template');
    setError('');
    try {
      saveFile(await downloadTemplate(), TEMPLATE_NAME);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy('');
    }
  }

  async function check(chosen: File) {
    const problem = workbookProblem(chosen);
    if (problem) {
      setError(problem);
      return;
    }
    setFile(chosen);
    setBusy('checking');
    setError('');
    try {
      setPreview(await previewImport(chosen));
      setSheet('facilities');
      setStage('preview');
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy('');
    }
  }

  async function confirm() {
    if (!file || !preview) return;
    setBusy('importing');
    setError('');
    try {
      setResult(await confirmImport(file, preview.fingerprint));
      setStage('done');
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy('');
    }
  }

  function startAgain() {
    setStage('upload');
    setFile(null);
    setPreview(null);
    setResult(null);
    setError('');
  }

  const toCreate = preview ? preview.summary.facilities.create + preview.summary.communityUnits.create : 0;
  const problems = preview ? problemRows(preview) : [];
  const blockers = problems.length;

  return (
    <section className="facilities">
      <div className="platform__title-row">
        <div>
          <h2>Facility management</h2>
          <p className="platform__hint">Health facilities and their Community Units, across all counties.</p>
        </div>
      </div>

      <div className="facilities__box">
        <FacilityTabs />
        <div className="facility-import">
          {!canImport ? (
            <InlineNotification kind="info" lowContrast hideCloseButton title="You can't import" subtitle="Importing needs the Import Facilities permission." />
          ) : (
            <>
              <Steps current={stage === 'upload' ? 1 : stage === 'preview' ? 2 : 4} />

              {error && <InlineNotification kind="error" lowContrast title="Something went wrong" subtitle={error} onClose={() => setError('')} />}

              {stage === 'upload' && (
                <div className="facility-import__start">
                  <div className="platform-card">
                    <h3>1. Get the template</h3>
                    <p className="platform__hint">
                      One workbook with two sheets, <strong>Facilities</strong> and <strong>Community Units</strong>. Units point to their facility by MFL code. County and
                      sub-county codes must already exist.
                    </p>
                    <BusyButton busy={busy === 'template'} busyText="Downloading..." kind="tertiary" renderIcon={Download} onClick={getTemplate}>
                      Download template
                    </BusyButton>
                  </div>
                  <div className="platform-card">
                    <h3>2. Upload the filled workbook</h3>
                    <p className="platform__hint">An .xlsx file up to 10 MB. Nothing is saved yet: you will see a preview first.</p>
                    {busy === 'checking' ? (
                      <InlineLoading description={`Checking ${file?.name ?? 'the workbook'}...`} />
                    ) : (
                      <FileUploaderDropContainer
                        accept={['.xlsx']}
                        labelText="Drag the workbook here or click to choose it"
                        onAddFiles={(_, { addedFiles }) => {
                          if (addedFiles[0]) void check(addedFiles[0]);
                        }}
                      />
                    )}
                  </div>
                </div>
              )}

              {stage === 'preview' && preview && (
                <div className="facility-import__preview">
                  <div className="facility-import__file">
                    <span>
                      <strong>{file?.name}</strong> <span className="platform__muted">· checked, nothing saved yet</span>
                    </span>
                    <Button kind="ghost" size="sm" onClick={startAgain}>
                      Choose another file
                    </Button>
                  </div>

                  <div className="facility-import__counts">
                    <Counts
                      title="Facilities"
                      items={[
                        { label: 'Rows', value: preview.summary.facilities.total },
                        { label: 'New', value: preview.summary.facilities.create, tone: 'new' },
                        { label: 'Already there', value: preview.summary.facilities.skip },
                        { label: 'Conflicts', value: preview.summary.facilities.conflicts, tone: 'bad' },
                      ]}
                    />
                    <Counts
                      title="Community Units"
                      items={[
                        { label: 'Rows', value: preview.summary.communityUnits.total },
                        { label: 'New', value: preview.summary.communityUnits.create, tone: 'new' },
                        { label: 'Already there', value: preview.summary.communityUnits.skip },
                        { label: 'Conflicts', value: preview.summary.communityUnits.conflicts, tone: 'bad' },
                      ]}
                    />
                  </div>

                  {!preview.canConfirm ? (
                    <InlineNotification
                      kind="error"
                      lowContrast
                      hideCloseButton
                      title={`${blockers} ${blockers === 1 ? 'row needs' : 'rows need'} fixing before importing.`}
                      subtitle="Fix them in the workbook and upload it again. Existing records are never overwritten."
                    />
                  ) : toCreate === 0 ? (
                    <InlineNotification kind="info" lowContrast hideCloseButton title="Nothing new to import." subtitle="Every row is already in the system." />
                  ) : null}

                  {blockers > 0 && (
                    <div className="platform-card facility-import__problems">
                      <div className="facility__units-head">
                        <h3>Problems ({blockers})</h3>
                        <Button
                          kind="ghost"
                          size="sm"
                          renderIcon={Download}
                          onClick={() => saveFile(new Blob([problemsCsv(preview)], { type: 'text/csv' }), `${(file?.name ?? 'workbook').replace(/\.xlsx$/i, '')}-problems.csv`)}
                        >
                          Download problems (.csv)
                        </Button>
                      </div>
                      <TableContainer>
                          <Table aria-label="Problems" size="sm">
                            <TableHead>
                              <TableRow>
                                <TableHeader>Sheet</TableHeader>
                                <TableHeader>Row</TableHeader>
                                <TableHeader>Column</TableHeader>
                                <TableHeader>Problem</TableHeader>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {problems.map((issue, index) => (
                                <TableRow key={`${issue.sheet}-${issue.row}-${index}`}>
                                  <TableCell>{issue.sheet}</TableCell>
                                  <TableCell>{issue.row}</TableCell>
                                  <TableCell>{issue.field}</TableCell>
                                  <TableCell>{issue.message}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </TableContainer>
                    </div>
                  )}

                  <div className="platform-card facility-import__rows">
                    <div className="facilities__status facility-import__sheets" role="group" aria-label="Sheet">
                      {(
                        [
                          ['facilities', `Facilities (${preview.facilities.length})`],
                          ['units', `Community Units (${preview.communityUnits.length})`],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={sheet === key}
                          className={sheet === key ? 'facilities__chip facilities__chip--on' : 'facilities__chip'}
                          onClick={() => setSheet(key)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <TableContainer>
                      <Table aria-label={sheet === 'facilities' ? 'Facility rows' : 'Community Unit rows'} size="sm">
                        <TableHead>
                          <TableRow>
                            <TableHeader>Row</TableHeader>
                            <TableHeader>{sheet === 'facilities' ? 'Facility' : 'Community Unit'}</TableHeader>
                            <TableHeader>{sheet === 'facilities' ? 'MFL code' : 'Facility MFL code'}</TableHeader>
                            <TableHeader>Result</TableHeader>
                            <TableHeader>Note</TableHeader>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {(sheet === 'facilities' ? preview.facilities : preview.communityUnits).map((row) => {
                            const tag = row.status ? statusTags[row.status] : null;
                            const sheetName = sheet === 'facilities' ? 'Facilities' : 'Community Units';
                            return (
                              <TableRow key={row.row}>
                                <TableCell>{row.row}</TableCell>
                                <TableCell>{row.name}</TableCell>
                                <TableCell>{'mflCode' in row ? row.mflCode : row.facilityMflCode}</TableCell>
                                <TableCell>
                                  {tag ? (
                                    <Tag size="sm" type={tag.type}>
                                      {tag.label}
                                    </Tag>
                                  ) : (
                                    <Tag size="sm" type="red">
                                      Problem
                                    </Tag>
                                  )}
                                </TableCell>
                                <TableCell className="facility-import__note">{reasonFor(sheetName, row, preview.errors)}</TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </div>

                  <div className="facility-import__actions">
                    <Button kind="secondary" onClick={startAgain}>
                      Cancel
                    </Button>
                    <BusyButton busy={busy === 'importing'} busyText="Importing..." disabled={!preview.canConfirm || toCreate === 0} onClick={confirm}>
                      {`Import ${preview.summary.facilities.create} ${preview.summary.facilities.create === 1 ? 'facility' : 'facilities'} and ${preview.summary.communityUnits.create} ${preview.summary.communityUnits.create === 1 ? 'unit' : 'units'}`}
                    </BusyButton>
                  </div>
                </div>
              )}

              {stage === 'done' && result && (
                <div className="facility-import__done">
                  <InlineNotification kind="success" lowContrast hideCloseButton title="Import finished." subtitle="Facilities were added first, then their Community Units." />
                  <div className="facility-import__counts">
                    <Counts
                      title="Facilities"
                      items={[
                        { label: 'Added', value: result.summary.facilities.created, tone: 'new' },
                        { label: 'Skipped', value: result.summary.facilities.skipped },
                      ]}
                    />
                    <Counts
                      title="Community Units"
                      items={[
                        { label: 'Added', value: result.summary.communityUnits.created, tone: 'new' },
                        { label: 'Skipped', value: result.summary.communityUnits.skipped },
                      ]}
                    />
                  </div>
                  <div className="facility-import__actions facility-import__actions--start">
                    <Button kind="tertiary" onClick={startAgain}>
                      Import another workbook
                    </Button>
                    <Button onClick={() => navigate('/platform/facilities')}>View facilities</Button>
                  </div>
                </div>
              )}
            </>
          )}

          {canSeeHistory && (
            <div className="platform-card facility-import__history">
              <h3>Past imports</h3>
              {history.firstLoad ? (
                <DataTableSkeleton columnCount={4} rowCount={3} showHeader={false} showToolbar={false} />
              ) : history.error ? (
                <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load past imports" subtitle={history.error} />
              ) : history.data.length === 0 ? (
                <p className="platform__muted">No imports yet.</p>
              ) : (
                <TableContainer>
                  <Table aria-label="Past imports" size="sm">
                    <TableHead>
                      <TableRow>
                        <TableHeader>When</TableHeader>
                        <TableHeader>By</TableHeader>
                        <TableHeader>Facilities added · skipped</TableHeader>
                        <TableHeader>Units added · skipped</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {history.data.map((entry) => (
                        <TableRow key={entry.id}>
                          <TableCell>{when(entry.createdAt)}</TableCell>
                          <TableCell>{entry.actor ? `${entry.actor.firstName} ${entry.actor.lastName}` : '—'}</TableCell>
                          <TableCell>
                            {entry.afterValues?.facilities?.created ?? 0} · {entry.afterValues?.facilities?.skipped ?? 0}
                          </TableCell>
                          <TableCell>
                            {entry.afterValues?.communityUnits?.created ?? 0} · {entry.afterValues?.communityUnits?.skipped ?? 0}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default FacilityImportPage;
