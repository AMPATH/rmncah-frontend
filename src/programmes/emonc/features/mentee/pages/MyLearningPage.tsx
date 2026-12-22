import { useState } from 'react'
import { Button, InlineNotification } from '@carbon/react'
import { Checkmark, Document, Education, Locked, TaskComplete } from '@carbon/icons-react'

import MaterialViewer from '../components/MaterialViewer'
import { sectionSlides } from '../services/sectionSlides.ts'
import { canViewInPage } from '../components/materialViewer.helpers.ts'
import MenteeLoadState from '../components/MenteeLoadState'
import { Empty, Kpi, OutOf, PageHeader, Progress, Status } from '../components/ui/MenteeUi'
import { materialIcon, moduleTone } from '../components/ui/menteeFormat'

import { useMenteeData } from '../hooks/useMenteeData'
import {
  downloadMaterialFile,
  getMenteeModules,
  markMaterialDone,
  type MenteeMaterial,
  type MenteeModule,
} from '../services/mentee.service.ts'
import { openFile } from '../services/openFile.ts'

interface MyLearningPageProps {
  title: string
}

// "1 h 30 min", "45 min"
function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours ? `${hours} h` : '', rest ? `${rest} min` : ''].filter(Boolean).join(' ')
}

function MyLearningPage({ title }: MyLearningPageProps) {
  const { data: modules, loading, error, reload } = useMenteeData(getMenteeModules)
  const [busyMaterialId, setBusyMaterialId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [viewing, setViewing] = useState<{ module: MenteeModule; material: MenteeMaterial } | null>(null)
  const [missingSlides, setMissingSlides] = useState<string | null>(null)

  // Opens a section's slides in the page, one slide at a time.
  function handleOpenSection(module: MenteeModule, section: MenteeModule['sections'][number], number: number) {
    const slides = sectionSlides(module.materials, number, section.title)
    if (slides) {
      setMissingSlides(null)
      setViewing({ module, material: slides })
    } else {
      setMissingSlides(section.id)
    }
  }

  async function handleMarkDone(module: MenteeModule, material: MenteeMaterial) {
    if (busyMaterialId || !module.progressId) return
    const progressId = module.progressId
    setBusyMaterialId(material.id)
    setActionError(null)
    try {
      await markMaterialDone(progressId, material.id, material.type === 'Video' ? material.durationSeconds : null)
      await reload()
      setViewing(null)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'This material could not be marked as done.')
    } finally {
      setBusyMaterialId(null)
    }
  }

  async function handleOpen(module: MenteeModule, material: MenteeMaterial) {
    if (busyMaterialId) return
    setActionError(null)
    if (canViewInPage(material)) {
      setViewing({ module, material })
      return
    }
    if (!material.hasFile && material.externalUrl) {
      window.open(material.externalUrl, '_blank', 'noopener,noreferrer')
      return
    }
    setBusyMaterialId(material.id)
    try {
      await openFile(() => downloadMaterialFile(material.id), material.fileName)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'This material could not be opened.')
    } finally {
      setBusyMaterialId(null)
    }
  }

  const subtitle = "Work through each module's materials and mark them done as you finish."

  if (!modules) {
    return (
      <div className="mws-page">
        <PageHeader title={title} subtitle={subtitle} />
        <MenteeLoadState loading={loading} error={error} onRetry={() => void reload()} what="modules" />
      </div>
    )
  }

  const cohorts = [...new Set(modules.map((module) => module.cohortName).filter(Boolean))]
  const totalSections = modules.reduce((total, module) => total + module.sections.length, 0)
  const completedSections = modules.reduce((total, module) => total + module.completedSections, 0)
  const materials = modules.flatMap((module) => module.materials)
  const completedModules = modules.filter((module) => module.status === 'Completed').length

  return (
    <div className="mws-page">
      <PageHeader eyebrow={cohorts.join(' · ') || null} title={title} subtitle={subtitle} />

      <section className="mws-kpis" aria-label="Summary">
        <Kpi icon={<Education size={16} />} label="Modules" value={modules.length} sub="Given to your cohort" />
        <Kpi
          icon={<Checkmark size={16} />}
          label="Completed"
          value={completedModules}
          sub={`${modules.filter((module) => module.status === 'In progress').length} in progress`}
        />
        <Kpi icon={<TaskComplete size={16} />} label="Sections" value={<OutOf value={completedSections} total={totalSections} />} sub="completed" />
        <Kpi
          icon={<Document size={16} />}
          label="Materials"
          value={<OutOf value={materials.filter((material) => material.completed).length} total={materials.length} />}
          sub="done"
        />
      </section>

      {actionError && (
        <InlineNotification
          className="mws-notice"
          kind="error"
          lowContrast
          title="That did not work."
          subtitle={actionError}
          onCloseButtonClick={() => setActionError(null)}
        />
      )}

      {modules.length === 0 ? (
        <div className="mws-panel">
          <Empty title="No modules yet">
            <p>Modules appear here once they are given to your cohort.</p>
          </Empty>
        </div>
      ) : (
        modules.map((module) => (
          <section key={module.assignmentId} className="mws-panel mws-module" aria-labelledby={`module-${module.assignmentId}`}>
            <div className="mws-module__header">
              <div className="mws-row-title">
                <span className="mws-row-title__icon mws-module__icon" aria-hidden="true">
                  <Education size={22} />
                </span>
                <div>
                  <h2 id={`module-${module.assignmentId}`} className="mws-module__title">
                    {module.title}
                  </h2>
                  {(module.description || module.cohortName) && (
                    <p className="mws-row-title__meta">{module.description || module.cohortName}</p>
                  )}
                  {module.durationMinutes ? (
                    <p className="mws-row-title__meta">About {formatMinutes(module.durationMinutes)} of learning</p>
                  ) : null}
                </div>
              </div>
              <div className="mws-module__status">
                <div className="mws-module__progress">
                  <Progress value={module.progress} label={`${module.title} progress`} />
                </div>
                <Status tone={moduleTone[module.status]}>{module.status}</Status>
              </div>
            </div>

            <div className="mws-module__body">
              <div className="mws-module__sections">
                <h3 className="mws-panel__section-label">Sections</h3>
                {module.sections.length === 0 ? (
                  <p className="mws-kpi__sub">No sections yet.</p>
                ) : (
                  <ol className="mws-steps">
                    {module.sections.map((section, index) => (
                      <li
                        key={section.id}
                        className={
                          section.completed ? 'mws-steps__item--done' : section.locked ? 'mws-steps__item--locked' : ''
                        }
                      >
                        <span className="mws-steps__mark" aria-hidden="true">
                          {section.completed ? <Checkmark size={14} /> : section.locked ? <Locked size={12} /> : null}
                        </span>
                        <span>
                          {section.locked || module.materialsLocked || module.materialsUnavailable ? (
                            section.title
                          ) : (
                            <button
                              type="button"
                              className="mws-steps__open"
                              aria-label={`Open section ${section.title}`}
                              onClick={() => handleOpenSection(module, section, index + 1)}
                            >
                              {section.title}
                            </button>
                          )}
                          {section.completed && <span className="cds--visually-hidden"> (completed)</span>}
                          {section.locked && <span className="cds--visually-hidden"> (locked)</span>}
                          {missingSlides === section.id && (
                            <span className="mws-steps__note" role="status">
                              {' '}No slides for this section yet.
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                {module.objectives && (
                  <>
                    <h3 className="mws-panel__section-label mws-module__objectives-label">You will learn to</h3>
                    <p className="mws-module__objectives">{module.objectives}</p>
                  </>
                )}
              </div>

              <div className="mws-module__materials">
                {module.materialsLocked ? (
                  <Empty title="Materials locked">
                    <p>The materials open once the first section of this module is unlocked.</p>
                  </Empty>
                ) : module.materialsUnavailable ? (
                  <Empty title="Materials not available">
                    <p>The materials for this module could not be loaded.</p>
                  </Empty>
                ) : module.materials.length === 0 ? (
                  <Empty title="No materials yet">
                    <p>No materials have been added to this module yet.</p>
                  </Empty>
                ) : (
                  <div className="mws-table-wrap">
                    <table className="mws-table">
                      <thead>
                        <tr>
                          <th scope="col">Materials</th>
                          <th scope="col" className="mws-table__end">
                            <span className="cds--visually-hidden">Actions</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {module.materials.map((material) => {
                          const canOpen = material.hasFile || Boolean(material.externalUrl)
                          const busy = busyMaterialId === material.id
                          return (
                            <tr key={material.id}>
                              <td>
                                <div className="mws-row-title">
                                  <span className="mws-row-title__icon mws-row-title__icon--plain" aria-hidden="true">
                                    {materialIcon[material.type]}
                                  </span>
                                  <div>
                                    <span className="mws-row-title__name">{material.title}</span>
                                    <span className="mws-row-title__meta">
                                      {material.type}
                                      {material.duration ? ` · ${material.duration}` : ''}
                                      {material.isRequired ? ' · Required' : ''}
                                      {!material.completed && material.watched > 0 ? ` · ${material.watched}% watched` : ''}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="mws-table__end">
                                <span className="mws-row-actions">
                                  {material.completed ? (
                                    <Status tone="green">Done</Status>
                                  ) : !module.progressId ? null : (
                                    <Button kind="ghost" size="sm" disabled={busy} onClick={() => void handleMarkDone(module, material)}>
                                      {busy ? 'Saving...' : 'Mark as done'}
                                    </Button>
                                  )}
                                  {canOpen && (
                                    <Button
                                      kind="tertiary"
                                      size="sm"
                                      disabled={busy}
                                      aria-label={`Open ${material.title}`}
                                      onClick={() => void handleOpen(module, material)}
                                    >
                                      Open
                                    </Button>
                                  )}
                                </span>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </section>
        ))
      )}

      <MaterialViewer
        key={viewing?.material.id ?? 'none'}
        material={viewing?.material ?? null}
        onClose={() => setViewing(null)}
        markingDone={viewing ? busyMaterialId === viewing.material.id : false}
        onMarkDone={
          viewing && viewing.module.progressId && !viewing.material.completed
            ? () => handleMarkDone(viewing.module, viewing.material)
            : undefined
        }
      />
    </div>
  )
}

export default MyLearningPage
