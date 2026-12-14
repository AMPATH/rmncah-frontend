import { useState } from 'react';
import { Document } from '@carbon/icons-react';
import { useCurrentUser } from '../../../context/currentUserContext';
import { formatDateTime } from '../../../utils/dates';
import type { EvidenceFile } from '../services/evidenceService';
import { fileSizeText, opensInBrowser } from '../services/evidenceService';
import { evidenceDownloadUrl } from '../services/backendRecommendationService';
import '../recommendations.scss';

function EvidenceList({ files }: { files: EvidenceFile[] }) {
  const { users } = useCurrentUser();
  const [openFailed, setOpenFailed] = useState('');

  // Files open through a short-lived link, fetched when clicked. A PDF or picture opens in a new
  // tab to read; any other file downloads, so no empty tab is left behind.
  async function openBackendFile(file: EvidenceFile) {
    setOpenFailed('');
    // The tab is opened straight away, during the click, so the browser doesn't block it.
    const tab = opensInBrowser(file.type) ? window.open('', '_blank') : null;
    try {
      const url = await evidenceDownloadUrl(file.backendId);
      if (tab) tab.location.href = url;
      else window.location.assign(url);
    } catch {
      tab?.close();
      setOpenFailed(file.id);
    }
  }

  if (files.length === 0) {
    return <p className="empty-note">No evidence attached.</p>;
  }

  return (
    <ul className="evidence-list">
      {files.map((file) => (
        <li key={file.id}>
          <Document size={16} aria-hidden="true" />
          <span>
            <button type="button" className="cds--link evidence-list__open" onClick={() => openBackendFile(file)}>
              {file.fileName}
            </button>
            <span className="evidence-list__meta">
              {fileSizeText(file.size)} · {formatDateTime(file.at)} ·{' '}
              {file.byName ?? users.find((user) => user.id === file.byUserId)?.fullName ?? 'Unknown user'}
            </span>
            {openFailed === file.id && (
              <span className="evidence-list__error" role="alert">
                Couldn't open the file. Try again.
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default EvidenceList;
