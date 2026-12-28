import { useState } from 'react'
import { Button, InlineNotification } from '@carbon/react'
import { Download } from '@carbon/icons-react'

import { saveFile } from '../../features/mentee/services/mentee.service.ts'
import { downloadReport } from '../../services/workflow.service.ts'
import type { ReportFormat } from '../../services/workflow.service.ts'

import '../../styles/workflow.scss'

interface ReportDownloadsProps {
  // Backend paths for each format, e.g. { pdf: '/emonc/reports/county/pdf', xlsx: '/emonc/reports/county/export' }.
  paths: Partial<Record<ReportFormat, string>>
  fileName: string
  assignmentId: string | null
  label?: string
}

const FORMAT_LABEL: Record<ReportFormat, string> = {
  pdf: 'PDF',
  xlsx: 'Excel',
}

// Buttons that download a report as PDF or Excel.
function ReportDownloads({ paths, fileName, assignmentId, label = 'Download' }: ReportDownloadsProps) {
  const [busy, setBusy] = useState<ReportFormat | null>(null)
  const [error, setError] = useState('')

  async function handleDownload(format: ReportFormat) {
    const path = paths[format]
    if (!path || busy) return
    setBusy(format)
    setError('')
    try {
      saveFile(await downloadReport(path, assignmentId), `${fileName}.${format}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The report could not be downloaded.')
    } finally {
      setBusy(null)
    }
  }

  const formats = (Object.keys(FORMAT_LABEL) as ReportFormat[]).filter((format) => paths[format])

  return (
    <div className="wf-downloads">
      {formats.map((format) => (
        <Button
          key={format}
          kind="tertiary"
          size="md"
          renderIcon={Download}
          disabled={busy !== null}
          onClick={() => void handleDownload(format)}
        >
          {busy === format ? 'Preparing...' : `${label} ${FORMAT_LABEL[format]}`}
        </Button>
      ))}
      {error && (
        <InlineNotification kind="error" lowContrast hideCloseButton title="The report was not downloaded" subtitle={error} />
      )}
    </div>
  )
}

export default ReportDownloads
