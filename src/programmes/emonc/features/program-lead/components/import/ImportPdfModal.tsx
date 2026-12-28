import { useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import {
  Checkbox,
  InlineLoading,
  InlineNotification,
  Modal,
  NumberInput,
  TextArea,
  TextInput,
} from '@carbon/react'

import { presentationFromPages, sectionCandidates, TITLE_MAX_LENGTH } from '../../services/pdfImport.ts'
import type { ImportedPresentation } from '../../services/pdfImport.ts'
import { readPdfPages } from '../../services/pdfReader.ts'
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, PartialImportError, importModule } from '../../services/program-lead-import.service.ts'
import { planSplit, splitPdf } from '../../services/splitPdf.ts'

import '../../styles/program-lead-import.scss'

interface ImportPdfModalProps {
  open: boolean
  onClose: () => void
  // Called after the module is created (fully or partly), to refresh the list.
  onImported: (message: string) => void
}

interface VideoRow {
  include: boolean
  title: string
  url: string
  slideNumber: number
  minutes: string
}

function megabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// Creates a module from its slides PDF: the title, sections and video links
// are read from the PDF, and the PDF becomes the slides (cut per section).
function ImportPdfModal({ open, onClose, onImported }: ImportPdfModalProps) {
  const [presentation, setPresentation] = useState<ImportedPresentation | null>(null)
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [reading, setReading] = useState(false)
  const [readError, setReadError] = useState('')

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [duration, setDuration] = useState('')
  const [chosenSections, setChosenSections] = useState<Set<number>>(new Set())
  const [videos, setVideos] = useState<VideoRow[]>([])

  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState('')
  const [saveError, setSaveError] = useState('')

  const candidates = useMemo(() => (presentation ? sectionCandidates(presentation) : []), [presentation])
  const chosen = useMemo(() => candidates.filter((slide) => chosenSections.has(slide.number)), [candidates, chosenSections])
  const split = useMemo(
    () =>
      presentation
        ? planSplit(
            chosen.map((slide) => ({ title: slide.title, slideNumber: slide.number })),
            presentation.slides.length,
          )
        : null,
    [presentation, chosen],
  )
  const cutting = Boolean(split && split.ranges.length > 0 && !split.problem)

  function reset() {
    setPresentation(null)
    setPdfFile(null)
    setReading(false)
    setReadError('')
    setTitle('')
    setDescription('')
    setDuration('')
    setChosenSections(new Set())
    setVideos([])
    setSaving(false)
    setProgress('')
    setSaveError('')
  }

  function close() {
    if (saving) return
    reset()
    onClose()
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    reset()
    setPdfFile(file)
    if (!/\.pdf$/i.test(file.name)) {
      setReadError('Choose a PDF file. In PowerPoint, use File, then Save as PDF.')
      return
    }
    setReading(true)
    try {
      const result = presentationFromPages(file.name, await readPdfPages(file))
      setPresentation(result)
      setTitle(result.moduleLabel ? `${result.moduleLabel}: ${result.title}` : result.title)
      setDescription(`Imported from ${file.name}.`)
      setDuration(result.durationMinutes ? String(result.durationMinutes) : '')
      setVideos(
        result.videos.map((video) => ({ include: true, title: video.title, url: video.url, slideNumber: video.slideNumber, minutes: '' })),
      )
    } catch (error) {
      setReadError(error instanceof Error ? error.message : 'This PDF could not be read.')
    } finally {
      setReading(false)
    }
  }

  function toggleSection(number: number, checked: boolean) {
    setChosenSections((current) => {
      const next = new Set(current)
      if (checked) next.add(number)
      else next.delete(number)
      return next
    })
  }

  function toggleAllSections(checked: boolean) {
    setChosenSections(new Set(checked ? candidates.map((slide) => slide.number) : []))
  }

  function updateVideo(index: number, change: Partial<VideoRow>) {
    setVideos((current) => current.map((video, position) => (position === index ? { ...video, ...change } : video)))
  }

  function validate(): string {
    if (!title.trim()) return 'Give the module a title.'
    if (title.trim().length > 200) return 'The title must be 200 characters or fewer.'
    if (!description.trim()) return 'Give the module a description.'
    if (duration && (!Number.isInteger(Number(duration)) || Number(duration) <= 0)) return 'The duration must be a whole number of minutes.'
    for (const video of videos.filter((row) => row.include)) {
      if (!video.title.trim()) return 'Every video needs a title.'
      if (!(Number(video.minutes) > 0)) return `Enter the length in minutes for "${video.title || video.url}".`
    }
    if (chosen.length > 0 && !cutting) return split?.problem || 'The PDF could not be cut at the ticked sections.'
    if (pdfFile && !cutting && pdfFile.size > MAX_UPLOAD_BYTES) {
      return `The PDF is ${megabytes(pdfFile.size)}, over the ${MAX_UPLOAD_MB} MB limit. Tick the sections to cut it into smaller parts.`
    }
    return ''
  }

  async function handleCreate() {
    const problem = validate()
    if (problem) {
      setSaveError(problem)
      return
    }
    if (!pdfFile || !presentation) return
    setSaving(true)
    setSaveError('')
    try {
      const moduleTitle = title.trim()
      // One PDF per section: the cut parts, or the whole PDF for a module
      // with a single section.
      let sectionPdfs: File[]
      if (cutting && split) {
        setProgress('Cutting the PDF into sections...')
        const parts = await splitPdf(pdfFile, split.ranges, pdfFile.name)
        const tooBig = parts.findIndex((part) => part.size > MAX_UPLOAD_BYTES)
        if (tooBig >= 0) {
          throw new Error(
            `The slides for "${split.ranges[tooBig].title}" are ${megabytes(parts[tooBig].size)}, over the ${MAX_UPLOAD_MB} MB limit. Tick another section inside it to make it smaller.`,
          )
        }
        sectionPdfs = parts
      } else {
        sectionPdfs = [pdfFile]
      }

      const result = await importModule(
        {
          title,
          description,
          durationMinutes: duration ? Number(duration) : null,
          sections: cutting && split ? split.ranges.map((range) => range.title) : [],
          sectionPdfs,
          videos: videos.filter((row) => row.include).map((row) => ({ title: row.title, url: row.url, minutes: Number(row.minutes) })),
        },
        setProgress,
      )
      const videoText = result.videos ? ` and ${result.videos} video${result.videos === 1 ? '' : 's'}` : ''
      onImported(
        `"${moduleTitle}" was created as a draft with ${result.sections} section${result.sections === 1 ? '' : 's'}, each with its PDF${videoText}.`,
      )
      reset()
      onClose()
    } catch (error) {
      if (error instanceof PartialImportError) {
        onImported(error.message)
        setSaveError(`${error.message} Finish it from the Module sections page: every section needs its PDF before publishing.`)
      } else {
        setSaveError(error instanceof Error ? error.message : 'The module could not be created.')
      }
    } finally {
      setSaving(false)
      setProgress('')
    }
  }

  return (
    <Modal
      open={open}
      size="lg"
      modalHeading="Import a module from PDF"
      modalLabel="Training modules"
      primaryButtonText={saving ? 'Creating...' : 'Create as draft'}
      secondaryButtonText="Cancel"
      primaryButtonDisabled={!presentation || saving}
      onRequestSubmit={() => void handleCreate()}
      onRequestClose={close}
      onSecondarySubmit={close}
      className="program-import"
    >
      <p className="program-import__intro">
        Choose the slides PDF for one module (in PowerPoint: File, then Save as PDF). The title, sections and video
        links are read from it for you to check, and the PDF becomes the slides mentees read in the system. Nothing is
        saved until you click Create as draft, and the module stays a draft until you publish it.
      </p>

      <label className="program-import__file">
        <span>Slides PDF</span>
        <input type="file" accept=".pdf,application/pdf" onChange={(event) => void handleFile(event)} disabled={saving} />
      </label>

      {reading && <InlineLoading description="Reading the slides..." />}
      {readError && <InlineNotification kind="error" lowContrast hideCloseButton title="That did not work." subtitle={readError} />}

      {presentation && pdfFile && (
        <div className="program-import__form">
          <p className="program-import__summary">
            {presentation.fileName}: {presentation.slides.length} slides read, {presentation.videos.length} video links
            found ({megabytes(pdfFile.size)}).
          </p>

          <TextInput id="import-title" labelText="Module title" value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
          <TextArea id="import-description" labelText="Description" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
          <TextInput
            id="import-duration"
            labelText="Estimated duration (minutes, optional)"
            inputMode="numeric"
            value={duration}
            onChange={(event) => setDuration(event.target.value.replace(/[^\d]/g, ''))}
          />

          <fieldset className="program-import__group">
            <legend>Sections</legend>
            <p className="program-import__hint">
              Tick the slides that start a section. Each section gets its own part of the PDF, which mentees open from
              the section list. If you tick none, the module gets one section and the whole PDF.
            </p>
            {candidates.length === 0 ? (
              <p className="program-import__hint">No slide titles were found.</p>
            ) : (
              <>
                <Checkbox
                  id="import-section-all"
                  labelText={`Select all slides (${chosen.length} of ${candidates.length} selected)`}
                  checked={chosen.length === candidates.length}
                  indeterminate={chosen.length > 0 && chosen.length < candidates.length}
                  disabled={saving}
                  onChange={(_event, { checked }) => toggleAllSections(checked)}
                />
                <div className="program-import__list">
                  {candidates.map((slide) => (
                    <Checkbox
                      key={slide.number}
                      id={`import-section-${slide.number}`}
                      labelText={`${slide.title} (slide ${slide.number})`}
                      checked={chosenSections.has(slide.number)}
                      onChange={(_event, { checked }) => toggleSection(slide.number, checked)}
                    />
                  ))}
                </div>
              </>
            )}
            {split?.problem && <p className="program-import__hint program-import__hint--error">{split.problem}</p>}
            {cutting && split && (
              <ol className="program-import__ranges">
                {split.ranges.map((range, index) => (
                  <li key={range.title + index}>
                    Section {index + 1}: {range.title}{' '}
                    <span>
                      (slide{range.firstPage === range.lastPage ? ` ${range.firstPage}` : `s ${range.firstPage}–${range.lastPage}`})
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </fieldset>

          <fieldset className="program-import__group">
            <legend>Videos</legend>
            {videos.length === 0 ? (
              <p className="program-import__hint">No YouTube or Vimeo links were found in the slides.</p>
            ) : (
              <ul className="program-import__videos">
                {videos.map((video, index) => (
                  <li key={video.url}>
                    <Checkbox
                      id={`import-video-${index}`}
                      labelText={`Include (slide ${video.slideNumber})`}
                      checked={video.include}
                      onChange={(_event, { checked }) => updateVideo(index, { include: checked })}
                    />
                    <TextInput
                      id={`import-video-title-${index}`}
                      labelText="Video title"
                      value={video.title}
                      maxLength={TITLE_MAX_LENGTH}
                      disabled={!video.include}
                      onChange={(event) => updateVideo(index, { title: event.target.value })}
                    />
                    <NumberInput
                      id={`import-video-minutes-${index}`}
                      label="Length (minutes)"
                      min={1}
                      allowEmpty
                      hideSteppers
                      value={video.minutes}
                      disabled={!video.include}
                      onChange={(_event, { value }) => updateVideo(index, { minutes: String(value ?? '') })}
                    />
                    <a href={video.url} target="_blank" rel="noopener noreferrer" className="program-import__link">
                      {video.url}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        </div>
      )}

      {progress && <InlineLoading description={progress} />}
      {saveError && <InlineNotification kind="error" lowContrast hideCloseButton title="Not finished." subtitle={saveError} />}
    </Modal>
  )
}

export default ImportPdfModal
