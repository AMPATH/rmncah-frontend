
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ChangeEvent } from 'react'

import {
  Button,
  Modal,
  Search,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  TextArea,
  TextInput,
} from '@carbon/react'

import {
  Add,
  Document,
  Download,
  Edit,
  TrashCan,
  Video,
  View,
} from '@carbon/icons-react'

import MaterialViewer from '../../mentee/components/MaterialViewer'

import type {
  ProgramLeadTrainingModule,
} from '../services/program-lead-training-modules.service'

import {
  createProgramLeadLearningMaterial,
  deleteProgramLeadLearningMaterial,
  downloadProgramLeadLearningMaterial,
  getProgramLeadLearningMaterialsData,
  updateProgramLeadLearningMaterial,
} from '../services/program-lead-learning-materials.service'

import type {
  LearningMaterialType,
  ProgramLeadLearningMaterial,
} from '../services/program-lead-learning-materials.service'

import {
  downloadProgramLeadSectionPdf,
} from '../services/program-lead-module-sections.service'

import type {
  ProgramLeadModuleSection,
} from '../services/program-lead-module-sections.service'

import '../../mentee/styles/mentee-ui.scss'
import '../styles/program-lead-learning-materials.scss'

interface LearningMaterialsPageProps {
  title: string
}

interface MaterialFormState {
  title: string
  description: string
  type: LearningMaterialType
  trainingModuleId: string
  externalUrl: string
  durationSeconds: string
  file: File | null
}

const materialTypes: {
  value: LearningMaterialType
  label: string
}[] = [
  { value: 'EBOOK', label: 'E-book' },
  { value: 'SLIDES', label: 'Slides' },
  { value: 'VIDEO', label: 'Video' },
]

// Filter value for PDFs that belong to module sections.
const SECTION_PDF_TYPE = 'SECTION_PDF'

const tableHeaders = [
  'Resource',
  'Module',
  'Type',
  'File / URL',
  'Last updated',
  'Actions',
]

const emptyForm: MaterialFormState = {
  title: '',
  description: '',
  type: 'EBOOK',
  trainingModuleId: '',
  externalUrl: '',
  durationSeconds: '',
  file: null,
}

const MAX_FILE_SIZE = 5 * 1024 * 1024

const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

const ALLOWED_FILE_EXTENSIONS = /\.(pdf|ppt|pptx|docx)$/i

const formatDate = (date: string) => {
  if (!date) return '—'

  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return date
  }

  return parsedDate.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const formatFileSize = (bytes: number | string | null) => {
  if (bytes === null || bytes === '') return '—'

  const size = Number(bytes)

  if (!Number.isFinite(size) || size < 0) return '—'
  if (size < 1024) return `${size} B`

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

const formatDuration = (seconds: number | null) => {
  if (!seconds || seconds < 1) return '—'

  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60

  if (minutes === 0) return `${remainingSeconds}s`

  return remainingSeconds > 0
    ? `${minutes}m ${remainingSeconds}s`
    : `${minutes}m`
}

const getMaterialTagType = (type: LearningMaterialType) => {
  switch (type) {
    case 'EBOOK':
      return 'blue' as const
    case 'SLIDES':
      return 'purple' as const
    case 'VIDEO':
      return 'teal' as const
  }
}

const getMaterialLabel = (type: LearningMaterialType) =>
  materialTypes.find((item) => item.value === type)?.label ?? type

const LearningMaterialsPage = ({
  title,
}: LearningMaterialsPageProps) => {
  const [modules, setModules] = useState<ProgramLeadTrainingModule[]>([])
  const [materials, setMaterials] = useState<ProgramLeadLearningMaterial[]>([])

  const [sectionPdfs, setSectionPdfs] =
    useState<ProgramLeadModuleSection[] | null>(null)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [moduleFilter, setModuleFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const [editingMaterial, setEditingMaterial] =
    useState<ProgramLeadLearningMaterial | null>(null)

  const [sectionToView, setSectionToView] =
    useState<ProgramLeadModuleSection | null>(null)

  const [materialToDelete, setMaterialToDelete] =
    useState<ProgramLeadLearningMaterial | null>(null)

  const [form, setForm] = useState<MaterialFormState>(emptyForm)

  // Initial load: state updates happen only after the asynchronous request.
  useEffect(() => {
    let cancelled = false

    const fetchInitialData = async () => {
      try {
        const result = await getProgramLeadLearningMaterialsData()

        if (cancelled) return

        setModules(result.modules)
        setMaterials(result.materials)
        setSectionPdfs(result.sectionPdfs)
        setLoadError(null)
      } catch (error) {
        if (cancelled) return

        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load learning materials.',
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void fetchInitialData()

    return () => {
      cancelled = true
    }
  }, [])

  // Used by Retry, Save and Delete actions.
  const loadData = useCallback(async () => {
    setLoading(true)
    setLoadError(null)

    try {
      const result = await getProgramLeadLearningMaterialsData()

      setModules(result.modules)
      setMaterials(result.materials)
      setSectionPdfs(result.sectionPdfs)
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load learning materials.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  const orderedModules = useMemo(
    () =>
      [...modules].sort((a, b) =>
        a.title.localeCompare(b.title),
      ),
    [modules],
  )

  const draftModules = useMemo(
    () =>
      orderedModules.filter(
        (module) => module.status === 'Draft',
      ),
    [orderedModules],
  )

  const filteredMaterials = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return materials.filter((material) => {
      const module = modules.find(
        (item) => item.id === material.trainingModuleId,
      )

      const matchesSearch =
        normalizedSearch.length === 0 ||
        material.title.toLowerCase().includes(normalizedSearch) ||
        (material.fileName?.toLowerCase().includes(normalizedSearch) ?? false) ||
        material.id.toLowerCase().includes(normalizedSearch) ||
        (module?.title.toLowerCase().includes(normalizedSearch) ?? false)

      const matchesModule =
        moduleFilter === 'all' ||
        material.trainingModuleId === moduleFilter

      const matchesType =
        typeFilter === 'all' ||
        material.type === typeFilter

      return matchesSearch && matchesModule && matchesType
    })
  }, [materials, modules, searchTerm, moduleFilter, typeFilter])

  const filteredSectionPdfs = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return (sectionPdfs ?? []).filter((section) => {
      const module = modules.find(
        (item) => item.id === section.trainingModuleId,
      )

      const matchesSearch = [
        section.title,
        section.pdf?.fileName,
        section.id,
        module?.title,
      ].some((text) => text?.toLowerCase().includes(normalizedSearch))

      const matchesModule =
        moduleFilter === 'all' ||
        section.trainingModuleId === moduleFilter

      const matchesType =
        typeFilter === 'all' || typeFilter === SECTION_PDF_TYPE

      return matchesSearch && matchesModule && matchesType
    })
  }, [sectionPdfs, modules, searchTerm, moduleFilter, typeFilter])

  const statistics = useMemo(
    () => ({
      total: materials.length,
      ebooks: materials.filter(
        (item) => item.type === 'EBOOK',
      ).length,
      slides: materials.filter(
        (item) => item.type === 'SLIDES',
      ).length,
      videos: materials.filter(
        (item) => item.type === 'VIDEO',
      ).length,
    }),
    [materials],
  )

  const getModule = (moduleId: string) =>
    modules.find((module) => module.id === moduleId)

  const getModuleTitle = (moduleId: string) =>
    getModule(moduleId)?.title ?? 'Unknown module'

  const isEditable = (material: ProgramLeadLearningMaterial) =>
    getModule(material.trainingModuleId)?.status === 'Draft'

  const updateForm = <K extends keyof MaterialFormState>(
    key: K,
    value: MaterialFormState[K],
  ) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }))
  }

  const resetForm = () => {
    setForm({
      ...emptyForm,
      trainingModuleId: draftModules[0]?.id ?? '',
    })

    setEditingMaterial(null)
    setActionError(null)
  }

  const openCreateModal = () => {
    resetForm()
    setIsModalOpen(true)
  }

  const openEditModal = (
    material: ProgramLeadLearningMaterial,
  ) => {
    setEditingMaterial(material)

    setForm({
      title: material.title,
      description: material.description ?? '',
      type: material.type,
      trainingModuleId: material.trainingModuleId,
      externalUrl: material.externalUrl ?? '',
      durationSeconds:
        material.durationSeconds === null
          ? ''
          : String(material.durationSeconds),
      file: null,
    })

    setActionError(null)
    setIsModalOpen(true)
  }

  const closeModal = () => {
    if (isSaving) return

    setIsModalOpen(false)
    resetForm()
  }

  const handleFileSelection = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile = event.target.files?.[0] ?? null

    if (!selectedFile) return

    const hasValidType =
      ALLOWED_FILE_TYPES.includes(selectedFile.type) ||
      ALLOWED_FILE_EXTENSIONS.test(selectedFile.name)

    if (!hasValidType) {
      setActionError(
        'Only PDF, PPT, PPTX and DOCX files are supported.',
      )
      event.target.value = ''
      return
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setActionError(
        'The selected file exceeds the 5 MB upload limit.',
      )
      event.target.value = ''
      return
    }

    setActionError(null)
    updateForm('file', selectedFile)
  }

  const handleSaveMaterial = async () => {
    if (isSaving) return

    const trimmedTitle = form.title.trim()
    const trimmedUrl = form.externalUrl.trim()
    const duration = Number(form.durationSeconds)

    if (!trimmedTitle || !form.trainingModuleId) {
      setActionError(
        'Enter a title and select a training module.',
      )
      return
    }

    if (
      !editingMaterial &&
      form.type !== 'VIDEO' &&
      !form.file
    ) {
      setActionError(
        'Select a PDF, PPT, PPTX or DOCX file to upload.',
      )
      return
    }

    if (
      form.type !== 'VIDEO' &&
      editingMaterial &&
      !editingMaterial.fileName &&
      !form.file
    ) {
      setActionError(
        'This material has no existing file. Select a file before saving.',
      )
      return
    }

    if (form.type === 'VIDEO') {
      if (!trimmedUrl) {
        setActionError('Enter an external video URL.')
        return
      }

      try {
        const parsedUrl = new URL(trimmedUrl)

        if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
          throw new Error('Invalid URL')
        }
      } catch {
        setActionError(
          'Enter a valid HTTP or HTTPS video URL.',
        )
        return
      }

      if (!Number.isInteger(duration) || duration < 1) {
        setActionError(
          'Enter a valid video duration in seconds.',
        )
        return
      }
    }

    try {
      setIsSaving(true)
      setActionError(null)

      if (editingMaterial) {
        await updateProgramLeadLearningMaterial(
          editingMaterial.id,
          {
            title: trimmedTitle,
            description: form.description.trim(),
            ...(form.type === 'VIDEO'
              ? {
                  externalUrl: trimmedUrl,
                  durationSeconds: duration,
                }
              : {}),
            ...(form.file
              ? { file: form.file }
              : {}),
          },
        )
      } else {
        const nextOrder =
          materials
            .filter(
              (item) =>
                item.trainingModuleId === form.trainingModuleId,
            )
            .reduce(
              (maximum, item) =>
                Math.max(maximum, item.displayOrder),
              0,
            ) + 1

        await createProgramLeadLearningMaterial({
          trainingModuleId: form.trainingModuleId,
          title: trimmedTitle,
          description: form.description.trim(),
          type: form.type,
          ...(form.type === 'VIDEO'
            ? {
                externalUrl: trimmedUrl,
                durationSeconds: duration,
              }
            : {
                file: form.file ?? undefined,
              }),
          displayOrder: nextOrder,
        })
      }

      setIsModalOpen(false)
      resetForm()

      await loadData()
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to save the learning material.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteMaterial = async () => {
    if (!materialToDelete || isSaving) return

    try {
      setIsSaving(true)
      setActionError(null)

      await deleteProgramLeadLearningMaterial(
        materialToDelete.id,
      )

      setMaterialToDelete(null)

      await loadData()
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to delete the learning material.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleDownload = async (
    material: ProgramLeadLearningMaterial,
  ) => {
    if (!material.fileName) {
      setActionError(
        'This learning material has no uploaded file.',
      )
      return
    }

    try {
      setActionError(null)

      const downloaded = await downloadProgramLeadLearningMaterial(
        material.id,
        material.fileName,
      )

      if (
        !(downloaded.blob instanceof Blob) ||
        downloaded.blob.size === 0
      ) {
        throw new Error(
          'The downloaded file is empty or invalid.',
        )
      }

      const objectUrl = URL.createObjectURL(downloaded.blob)
      const anchor = document.createElement('a')

      anchor.href = objectUrl
      anchor.download =
        downloaded.fileName || material.fileName
      anchor.style.display = 'none'

      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()

      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl)
      }, 1000)
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to download the learning material.',
      )
    }
  }

  const isFormValid =
    form.title.trim().length > 0 &&
    form.trainingModuleId.length > 0 &&
    (
      form.type === 'VIDEO'
        ? form.externalUrl.trim().length > 0 &&
          Number.isInteger(Number(form.durationSeconds)) &&
          Number(form.durationSeconds) > 0
        : Boolean(form.file) ||
          Boolean(editingMaterial?.fileName)
    )

  return (
    <div className="program-learning-materials">
      <header className="program-learning-materials__header">
        <div>
          <span className="program-learning-materials__eyebrow">
            PROGRAM CONTENT MANAGEMENT
          </span>

          <h1 className="program-learning-materials__title">
            {title}
          </h1>

          <p className="program-learning-materials__description">
            Upload and manage e-books and presentation slides, and link
            training videos to their relevant modules.
          </p>
        </div>

        <Button
          renderIcon={Add}
          onClick={openCreateModal}
          disabled={loading || draftModules.length === 0}
        >
          Add learning material
        </Button>
      </header>

      {loadError && (
        <p role="alert">
          Unable to load learning materials: {loadError}
        </p>
      )}

      {!loading && !loadError && sectionPdfs === null && (
        <p role="alert">
          Section PDFs could not be loaded, so they are not listed below.
        </p>
      )}

      {actionError && !isModalOpen && !materialToDelete && (
        <p role="alert">{actionError}</p>
      )}

      <section className="program-learning-materials__statistics">
        <div className="program-learning-materials__stat-card">
          <div className="program-learning-materials__stat-icon">
            <Document size={20} />
          </div>

          <div>
            <span>Total materials</span>
            <strong>{statistics.total}</strong>
          </div>
        </div>

        <div className="program-learning-materials__stat-card">
          <div className="program-learning-materials__stat-icon program-learning-materials__stat-icon--ebook">
            <Document size={20} />
          </div>

          <div>
            <span>E-books</span>
            <strong>{statistics.ebooks}</strong>
          </div>
        </div>

        <div className="program-learning-materials__stat-card">
          <div className="program-learning-materials__stat-icon program-learning-materials__stat-icon--slides">
            <Document size={20} />
          </div>

          <div>
            <span>Slide decks</span>
            <strong>{statistics.slides}</strong>
          </div>
        </div>

        <div className="program-learning-materials__stat-card">
          <div className="program-learning-materials__stat-icon program-learning-materials__stat-icon--video">
            <Video size={20} />
          </div>

          <div>
            <span>Training videos</span>
            <strong>{statistics.videos}</strong>
          </div>
        </div>

        <div className="program-learning-materials__stat-card">
          <div className="program-learning-materials__stat-icon program-learning-materials__stat-icon--pdf">
            <Document size={20} />
          </div>

          <div>
            <span>Section PDFs</span>
            <strong>{sectionPdfs?.length ?? '—'}</strong>
          </div>
        </div>
      </section>

      <section className="program-learning-materials__directory">
        <div className="program-learning-materials__directory-header">
          <div>
            <h2>Learning material directory</h2>
            <p>
              Browse and manage resources assigned to the training
              programme.
            </p>
          </div>

          <span className="program-learning-materials__record-count">
            {filteredMaterials.length + filteredSectionPdfs.length} of{' '}
            {materials.length + (sectionPdfs?.length ?? 0)} items
          </span>
        </div>

        <div className="program-learning-materials__toolbar">
          <div className="program-learning-materials__search">
            <Search
              id="learning-material-search"
              labelText="Search learning materials"
              placeholder="Search by title, file or module"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
            />
          </div>

          <div className="program-learning-materials__filter">
            <Select
              id="learning-material-module-filter"
              labelText="Filter by module"
              value={moduleFilter}
              onChange={(event) =>
                setModuleFilter(event.target.value)
              }
            >
              <SelectItem value="all" text="All modules" />

              {orderedModules.map((module) => (
                <SelectItem
                  key={module.id}
                  value={module.id}
                  text={module.title}
                />
              ))}
            </Select>
          </div>

          <div className="program-learning-materials__filter">
            <Select
              id="learning-material-type-filter"
              labelText="Filter by type"
              value={typeFilter}
              onChange={(event) =>
                setTypeFilter(event.target.value)
              }
            >
              <SelectItem value="all" text="All types" />

              {materialTypes.map((type) => (
                <SelectItem
                  key={type.value}
                  value={type.value}
                  text={type.label}
                />
              ))}

              <SelectItem value={SECTION_PDF_TYPE} text="Section PDF" />
            </Select>
          </div>
        </div>

        <div className="program-learning-materials__table-container">
          <Table size="lg" useZebraStyles={false}>
            <TableHead>
              <TableRow>
                {tableHeaders.map((header) => (
                  <TableHeader key={header}>
                    {header}
                  </TableHeader>
                ))}
              </TableRow>
            </TableHead>

            <TableBody>
              {filteredMaterials.map((material) => (
                <TableRow key={material.id}>
                  <TableCell>
                    <div className="program-learning-materials__resource">
                      <strong>{material.title}</strong>
                      <span>{material.id}</span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <span className="program-learning-materials__module-name">
                      {getModuleTitle(material.trainingModuleId)}
                    </span>
                  </TableCell>

                  <TableCell>
                    <Tag type={getMaterialTagType(material.type)}>
                      {getMaterialLabel(material.type)}
                    </Tag>
                  </TableCell>

                  <TableCell>
                    <div className="program-learning-materials__file">
                      {material.type === 'VIDEO' ? (
                        <>
                          <span>
                            {material.externalUrl || 'No URL available'}
                          </span>

                          <small>
                            Duration: {formatDuration(material.durationSeconds)}
                          </small>
                        </>
                      ) : (
                        <>
                          <span>
                            {material.fileName || 'No file available'}
                          </span>

                          <small>
                            {formatFileSize(material.fileSize)}
                          </small>
                        </>
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    {formatDate(material.updatedAt)}
                  </TableCell>

                  <TableCell>
                    <div className="program-learning-materials__actions">
                      {!material.isActive && (
                        <Tag type="gray">Inactive</Tag>
                      )}

                      {material.type === 'VIDEO' &&
                        material.externalUrl && (
                          <a
                            className="program-learning-materials__resource-link"
                            href={material.externalUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open
                          </a>
                        )}

                      {material.type !== 'VIDEO' &&
                        material.isActive && (
                          <Button
                            kind="ghost"
                            size="sm"
                            renderIcon={Download}
                            onClick={() =>
                              void handleDownload(material)
                            }
                          >
                            Download
                          </Button>
                        )}

                      {isEditable(material) ? (
                        <>
                          <Button
                            kind="ghost"
                            size="sm"
                            renderIcon={Edit}
                            onClick={() =>
                              openEditModal(material)
                            }
                          >
                            Edit
                          </Button>

                          <Button
                            kind="ghost"
                            size="sm"
                            renderIcon={TrashCan}
                            onClick={() => {
                              setActionError(null)
                              setMaterialToDelete(material)
                            }}
                          >
                            Delete
                          </Button>
                        </>
                      ) : (
                        <Tag type="gray">
                          Module published
                        </Tag>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}

              {filteredSectionPdfs.map((section) => (
                <TableRow key={`section-${section.id}`}>
                  <TableCell>
                    <div className="program-learning-materials__resource">
                      <strong>{section.title}</strong>
                      <span>{section.id}</span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <span className="program-learning-materials__module-name">
                      {getModuleTitle(section.trainingModuleId)}
                    </span>
                  </TableCell>

                  <TableCell>
                    <Tag type="red">Section PDF</Tag>
                  </TableCell>

                  <TableCell>
                    <div className="program-learning-materials__file">
                      <span>{section.pdf?.fileName}</span>
                      <small>
                        {formatFileSize(section.pdf?.fileSize ?? null)}
                      </small>
                    </div>
                  </TableCell>

                  <TableCell>
                    {formatDate(section.updatedAt)}
                  </TableCell>

                  <TableCell>
                    <div className="program-learning-materials__actions">
                      {getModule(section.trainingModuleId)?.status === 'Published' ? (
                        <Button
                          kind="ghost"
                          size="sm"
                          renderIcon={View}
                          onClick={() => setSectionToView(section)}
                        >
                          View
                        </Button>
                      ) : (
                        <Tag type="gray">Publish module to view</Tag>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}

              {filteredMaterials.length + filteredSectionPdfs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={tableHeaders.length}>
                    <div className="program-learning-materials__empty">
                      <Document size={32} />

                      <h3>
                        {loading
                          ? 'Loading learning materials'
                          : loadError
                            ? 'Learning materials unavailable'
                            : 'No learning materials found'}
                      </h3>

                      <p>
                        {loading
                          ? 'Loading records from the EmONC backend.'
                          : loadError
                            ? 'The learning materials could not be retrieved. Please try again.'
                            : 'Try changing your search or filters, or add a new learning material to a draft module.'}
                      </p>

                      {!loading && !loadError && (
                        <Button
                          kind="tertiary"
                          renderIcon={Add}
                          onClick={openCreateModal}
                          disabled={draftModules.length === 0}
                        >
                          Add learning material
                        </Button>
                      )}

                      {!loading && loadError && (
                        <Button
                          kind="tertiary"
                          onClick={() => void loadData()}
                        >
                          Retry
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      {sectionToView?.pdf && (
        <MaterialViewer
          key={sectionToView.id}
          material={{
            id: sectionToView.id,
            title: sectionToView.title,
            hasFile: true,
            fileName: sectionToView.pdf.fileName,
            externalUrl: null,
          }}
          loadFile={() => downloadProgramLeadSectionPdf(sectionToView.id)}
          onClose={() => setSectionToView(null)}
        />
      )}

      <Modal
        open={isModalOpen}
        modalHeading={
          editingMaterial
            ? 'Edit learning material'
            : 'Add learning material'
        }
        primaryButtonText={
          isSaving
            ? 'Saving...'
            : editingMaterial
              ? 'Save changes'
              : 'Add material'
        }
        secondaryButtonText="Cancel"
        onRequestClose={closeModal}
        onRequestSubmit={handleSaveMaterial}
        primaryButtonDisabled={!isFormValid || isSaving}
        size="lg"
      >
        <div className="program-learning-materials__form">
          {actionError && (
            <p role="alert">{actionError}</p>
          )}

          <TextInput
            id="material-title"
            labelText="Material title"
            placeholder="Enter a descriptive resource title"
            value={form.title}
            onChange={(event) =>
              updateForm('title', event.target.value)
            }
          />

          <TextArea
            id="material-description"
            labelText="Description"
            placeholder="Describe what this resource covers"
            rows={3}
            value={form.description}
            onChange={(event) =>
              updateForm('description', event.target.value)
            }
          />

          <div className="program-learning-materials__form-row">
            <Select
              id="material-type"
              labelText="Material type"
              value={form.type}
              disabled={Boolean(editingMaterial)}
              onChange={(event) =>
                updateForm(
                  'type',
                  event.target.value as LearningMaterialType,
                )
              }
            >
              {materialTypes.map((type) => (
                <SelectItem
                  key={type.value}
                  value={type.value}
                  text={type.label}
                />
              ))}
            </Select>

            <Select
              id="material-module"
              labelText="Training module"
              value={form.trainingModuleId}
              disabled={Boolean(editingMaterial)}
              onChange={(event) =>
                updateForm(
                  'trainingModuleId',
                  event.target.value,
                )
              }
            >
              {(
                editingMaterial
                  ? orderedModules.filter(
                      (module) =>
                        module.id === form.trainingModuleId,
                    )
                  : draftModules
              ).map((module) => (
                <SelectItem
                  key={module.id}
                  value={module.id}
                  text={module.title}
                />
              ))}
            </Select>
          </div>

          {form.type === 'VIDEO' ? (
            <>
              <TextInput
                id="material-resource-url"
                labelText="Video URL"
                placeholder="https://example.com/video"
                value={form.externalUrl}
                onChange={(event) =>
                  updateForm(
                    'externalUrl',
                    event.target.value,
                  )
                }
              />

              <TextInput
                id="material-duration"
                labelText="Video duration (seconds)"
                type="number"
                min={1}
                placeholder="Enter duration in seconds"
                value={form.durationSeconds}
                onChange={(event) =>
                  updateForm(
                    'durationSeconds',
                    event.target.value,
                  )
                }
              />

              <p className="program-learning-materials__form-note">
                Video materials are accessed through their external URL.
                The backend requires a valid URL and duration.
              </p>
            </>
          ) : (
            <div className="program-learning-materials__file-field">
              <label htmlFor="material-file">
                {editingMaterial
                  ? 'Replace resource file (optional)'
                  : 'Select resource file'}
              </label>

              <input
                id="material-file"
                type="file"
                accept=".pdf,.ppt,.pptx,.docx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileSelection}
              />

              <span>
                Supported formats: PDF, PPT, PPTX and DOCX. Maximum file size: 5 MB.
              </span>

              {form.file && (
                <div className="program-learning-materials__selected-file">
                  <Document size={18} />

                  <div>
                    <strong>{form.file.name}</strong>
                    <span>
                      {formatFileSize(form.file.size)}
                    </span>
                  </div>
                </div>
              )}

              {!form.file && editingMaterial?.fileName && (
                <div className="program-learning-materials__selected-file">
                  <Document size={18} />

                  <div>
                    <strong>{editingMaterial.fileName}</strong>
                    <span>
                      Existing file · {formatFileSize(editingMaterial.fileSize)}
                    </span>
                  </div>
                </div>
              )}

              <p className="program-learning-materials__form-note">
                Leave the file empty when editing to retain the existing
                uploaded file.
              </p>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={Boolean(materialToDelete)}
        modalHeading="Delete learning material?"
        primaryButtonText={
          isSaving ? 'Deleting...' : 'Delete material'
        }
        secondaryButtonText="Cancel"
        primaryButtonDisabled={isSaving}
        danger
        onRequestClose={() => {
          if (!isSaving) {
            setMaterialToDelete(null)
            setActionError(null)
          }
        }}
        onRequestSubmit={handleDeleteMaterial}
      >
        <p>
          Are you sure you want to delete{' '}
          <strong>{materialToDelete?.title}</strong>? This action
          permanently removes the learning material and its uploaded file.
        </p>

        {actionError && (
          <p role="alert">{actionError}</p>
        )}
      </Modal>
    </div>
  )
}

export default LearningMaterialsPage
