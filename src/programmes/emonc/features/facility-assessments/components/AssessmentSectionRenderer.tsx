import type {
  BackendAssessmentQuestion,
  BackendAssessmentSection,
  BackendFacility,
} from '../data/assessment-backend.types'

type AnswerValue = unknown
type AnswerMap = Record<string, AnswerValue>
type Config = Record<string, unknown>

interface AssessmentSectionRendererProps {
  section: BackendAssessmentSection
  answers: AnswerMap
  onAnswerChange: (questionId: string, answer: AnswerValue) => void
  facility?: BackendFacility
  readOnly?: boolean
}

interface Choice {
  value: string
  label: string
}

interface ProfileGroup {
  title: string
  description: string
  start: number
  end: number
}

interface CompositeGroup {
  id: string
  title: string
  parts: Config[]
}

const PROFILE_GROUPS: ProfileGroup[] = [
  {
    title: 'Facility classification',
    description: 'Confirm the facility type and location details.',
    start: 0,
    end: 3,
  },
  {
    title: 'Assessment details',
    description: 'Record when the assessment is conducted and the period under review.',
    start: 3,
    end: 7,
  },
  {
    title: 'Essential service information',
    description: 'Record the availability and delivery of relevant services.',
    start: 7,
    end: 11,
  },
  {
    title: 'Guidelines and protocols',
    description: 'Confirm which guidelines and clinical protocols are available at the facility.',
    start: 11,
    end: 17,
  },
]

function asObject(value: unknown): Config {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Config
    : {}
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function getChoices(value: unknown): Choice[] {
  return asArray(value).flatMap((item): Choice[] => {
    if (typeof item === 'string' || typeof item === 'number') {
      return [{ value: String(item), label: String(item) }]
    }

    const option = asObject(item)
    const optionValue = option.value ?? option.code ?? option.id
    const optionLabel =
      option.label ?? option.name ?? option.title ?? optionValue

    if (optionValue === undefined || optionValue === null) return []

    return [{
      value: String(optionValue),
      label: String(optionLabel),
    }]
  })
}

function getQuestionConfig(question: BackendAssessmentQuestion): Config {
  return asObject(question.configuration)
}

function getResponseType(question: BackendAssessmentQuestion): string {
  const configuration = getQuestionConfig(question)

  return String(
    configuration.responseType ?? question.type ?? '',
  ).toUpperCase()
}

function getOptions(question: BackendAssessmentQuestion): Choice[] {
  return getChoices(getQuestionConfig(question).options)
}

function getCompositeParts(question: BackendAssessmentQuestion): Config[] {
  const configuration = getQuestionConfig(question)
  const nestedConfig = asObject(configuration.config)

  return asArray(nestedConfig.parts).map(asObject)
}

function getDisplayLabel(part: Config, fallback: string): string {
  return String(part.label ?? part.title ?? part.question ?? fallback)
}

// Returns the first value that is a non-empty string, otherwise undefined.
function readText(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim() !== '') return value.trim()
  }
  return undefined
}

function getPartKey(part: Config, fallback: string): string {
  return String(part.key ?? part.code ?? fallback)
}

// Looks for a group name stored on a single composite part.
function getPartGroupLabel(part: Config): string | undefined {
  if (part.group !== null && typeof part.group === 'object') {
    const group = asObject(part.group)
    return readText(group.label, group.title, group.name, group.key, group.code)
  }

  return readText(
    part.groupLabel,
    part.groupTitle,
    part.groupName,
    part.group,
    part.groupKey,
  )
}

// Finds the size of a block of labels that repeats through the whole list,
// e.g. [A, B, C, A, B, C, A, B, C] -> 3. Blocks must be at least 3 long
// so small composites (for example Day/Night pairs) are never regrouped.
function findRepeatingBlockSize(labels: string[]): number | null {
  const total = labels.length

  for (let size = 3; size <= total / 2; size += 1) {
    if (total % size !== 0) continue

    if (labels.every((label, index) => label === labels[index % size])) {
      return size
    }
  }

  return null
}

/**
 * Works out whether a composite question's parts belong to separate groups.
 * It only uses information that is already in the template, in this order:
 *   1. an explicit `config.groups` list (each group naming its part keys)
 *   2. a group name stored on every part (label/title/name/key)
 *   3. the part labels repeating in equal blocks (e.g. 5 labels x 3)
 * Returns null when no grouping is found, so the question renders flat
 * exactly as before.
 */
function getCompositeGroups(
  question: BackendAssessmentQuestion,
  parts: Config[],
): CompositeGroup[] | null {
  if (parts.length < 2) return null

  const nestedConfig = asObject(getQuestionConfig(question).config)

  // 1. Explicit groups declared in the template
  const declared = asArray(nestedConfig.groups).map(asObject)

  if (declared.length > 1) {
    const partsByKey = new Map<string, Config>()
    parts.forEach((part, index) => {
      partsByKey.set(getPartKey(part, String(index)), part)
    })

    const groups = declared.map((group, index): CompositeGroup => {
      const keys = asArray(
        group.parts ?? group.partKeys ?? group.fields ?? group.keys,
      ).map((item) => {
        if (item !== null && typeof item === 'object') {
          const entry = asObject(item)
          return String(entry.key ?? entry.code ?? '')
        }
        return String(item)
      })

      return {
        id: `group-${index + 1}`,
        title:
          readText(group.label, group.title, group.name) ??
          `Group ${index + 1}`,
        parts: keys
          .map((key) => partsByKey.get(key))
          .filter((part): part is Config => part !== undefined),
      }
    }).filter((group) => group.parts.length > 0)

    const covered = groups.reduce((sum, group) => sum + group.parts.length, 0)

    // Only trust the declared groups if every part is placed exactly once
    if (groups.length > 1 && covered === parts.length) return groups
  }

  // 2. A group name stored on each part
  const partGroupLabels = parts.map(getPartGroupLabel)

  if (partGroupLabels.every((label) => label !== undefined)) {
    const order: string[] = []
    const buckets = new Map<string, Config[]>()

    parts.forEach((part, index) => {
      const label = partGroupLabels[index] as string

      if (!buckets.has(label)) {
        buckets.set(label, [])
        order.push(label)
      }
      buckets.get(label)?.push(part)
    })

    if (order.length > 1 && order.length < parts.length) {
      return order.map((label, index) => ({
        id: `group-${index + 1}`,
        title: label,
        parts: buckets.get(label) ?? [],
      }))
    }
  }

  // 3. Part labels that repeat in equal blocks (no group names available)
  const labels = parts.map((part, index) =>
    getDisplayLabel(part, getPartKey(part, String(index))).trim().toLowerCase(),
  )
  const blockSize = findRepeatingBlockSize(labels)

  if (blockSize !== null) {
    const groupCount = parts.length / blockSize

    return Array.from({ length: groupCount }, (_, index): CompositeGroup => ({
      id: `group-${index + 1}`,
      title: `Group ${index + 1}`,
      parts: parts.slice(index * blockSize, (index + 1) * blockSize),
    }))
  }

  return null
}

function isAnswered(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.keys(value).length > 0
  return true
}

function getInputValue(value: unknown, type: 'date' | 'time'): string {
  if (value === null || value === undefined) return ''

  const raw = String(value)

  if (type === 'date') {
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})/)
    return match?.[1] ?? raw
  }

  const match = raw.match(/(\d{2}:\d{2})/)
  return match?.[1] ?? raw
}

function FacilityDetails({ facility }: { facility?: BackendFacility }) {
  if (!facility) return null

  const details = [
    { label: 'Facility name', value: facility.name },
    { label: 'MFL code', value: facility.mflCode || 'Not recorded' },
    { label: 'Facility level', value: facility.level || 'Not recorded' },
    { label: 'Facility type', value: facility.type || 'Not recorded' },
    { label: 'Ownership', value: facility.ownership || 'Not recorded' },
    { label: 'County', value: facility.subCounty?.county?.name || 'Not recorded' },
    { label: 'Sub-county', value: facility.subCounty?.name || 'Not recorded' },
  ]

  return (
    <section className="assessment-profile-details" aria-label="Selected facility details">
      <div className="assessment-profile-details__heading">
        <div>
          <h3>Selected facility</h3>
          <p>Facility details are taken from the registered facility record.</p>
        </div>
        <span>Facility record</span>
      </div>

      <div className="assessment-profile-details__grid">
        {details.map((detail) => (
          <div className="assessment-profile-details__item" key={detail.label}>
            <span>{detail.label}</span>
            <strong>{detail.value}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}
function ChoiceControl({
  id,
  label,
  options,
  value,
  onChange,
  multiple = false,
  readOnly = false,
}: {
  id: string
  label: string
  options: Choice[]
  value: unknown
  onChange: (value: unknown) => void
  multiple?: boolean
  readOnly?: boolean
}) {
  if (multiple) {
    const selected = Array.isArray(value) ? value.map(String) : []

    return (
      <fieldset className="assessment-question__response">
        <legend>{label}</legend>
        <div className="assessment-question__checklist">
          {options.map((option) => (
            <label key={option.value}>
              <input
                type="checkbox"
                name={id}
                value={option.value}
                checked={selected.includes(option.value)}
                disabled={readOnly}
                onChange={(event) => {
                  const next = event.target.checked
                    ? [...selected, option.value]
                    : selected.filter((item) => item !== option.value)

                  onChange(next)
                }}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    )
  }

  return (
    <div className="assessment-question__response">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value === null || value === undefined ? '' : String(value)}
        disabled={readOnly}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">Select an option</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function YesNoControl({
  id,
  label,
  value,
  onChange,
  options,
  readOnly = false,
}: {
  id: string
  label: string
  value: unknown
  onChange: (value: unknown) => void
  options: Choice[]
  readOnly?: boolean
}) {
  const choices = options.length > 0
    ? options
    : [
        { value: 'YES', label: 'Yes' },
        { value: 'NO', label: 'No' },
      ]

  return (
    <fieldset className="assessment-question__response">
      <legend>{label}</legend>
      <div className="assessment-question__choices">
        {choices.map((option) => {
          const selected =
            String(value ?? '').toUpperCase() === option.value.toUpperCase()

          return (
            <label
              className={`assessment-question__choice${selected ? ' is-selected' : ''}`}
              key={option.value}
            >
              <input
                type="radio"
                name={id}
                value={option.value}
                checked={selected}
                disabled={readOnly}
                onChange={() => onChange(option.value)}
              />
              <span>{option.label}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function ScalarControl({
  id,
  label,
  type,
  value,
  onChange,
  readOnly = false,
  helpText,
}: {
  id: string
  label: string
  type: 'text' | 'number' | 'date' | 'time'
  value: unknown
  onChange: (value: unknown) => void
  readOnly?: boolean
  helpText?: string
}) {
  const inputValue = type === 'date' || type === 'time'
    ? getInputValue(value, type)
    : value === null || value === undefined
      ? ''
      : String(value)

  return (
    <div className="assessment-question__response">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        value={inputValue}
        disabled={readOnly}
        min={type === 'number' ? 0 : undefined}
        onChange={(event) => {
          const raw = event.target.value

          if (raw === '') {
            onChange(null)
          } else if (type === 'number') {
            onChange(Number(raw))
          } else {
            onChange(raw)
          }
        }}
      />
      {helpText && <small>{helpText}</small>}
    </div>
  )
}

function CompositePart({
  questionId,
  part,
  value,
  onChange,
  readOnly,
}: {
  questionId: string
  part: Config
  value: unknown
  onChange: (value: unknown) => void
  readOnly: boolean
}) {
  const key = String(part.key ?? part.code ?? '')
  if (!key) return null

  const label = getDisplayLabel(part, key)
  const type = String(part.type ?? '').toUpperCase()
  const options = getChoices(part.options)
  const id = `${questionId}-${key}`

  if (type === 'YES_NO') {
    return (
      <YesNoControl
        id={id}
        label={label}
        value={value}
        options={options}
        readOnly={readOnly}
        onChange={onChange}
      />
    )
  }

  if (type === 'SELECT') {
    return (
      <ChoiceControl
        id={id}
        label={label}
        options={options}
        value={value}
        readOnly={readOnly}
        onChange={onChange}
      />
    )
  }

  if (type === 'MULTI_SELECT') {
    return (
      <ChoiceControl
        id={id}
        label={label}
        options={options}
        value={value}
        multiple
        readOnly={readOnly}
        onChange={onChange}
      />
    )
  }

  if (type === 'NUMBER' || type === 'TEXT' || type === 'DATE' || type === 'TIME') {
    return (
      <ScalarControl
        id={id}
        label={label}
        type={type.toLowerCase() as 'number' | 'text' | 'date' | 'time'}
        value={value}
        readOnly={readOnly}
        onChange={onChange}
      />
    )
  }

  return (
    <div className="assessment-question__response">
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        value={typeof value === 'string' ? value : ''}
        disabled={readOnly}
        onChange={(event) => onChange(event.target.value || null)}
      />
    </div>
  )
}

function QuestionResponse({
  question,
  value,
  onChange,
  readOnly,
}: {
  question: BackendAssessmentQuestion
  value: unknown
  onChange: (value: unknown) => void
  readOnly: boolean
}) {
  const configuration = getQuestionConfig(question)
  const type = getResponseType(question)
  const options = getOptions(question)
  const helpText = typeof configuration.helpText === 'string'
    ? configuration.helpText
    : undefined

  if (type === 'YES_NO') {
    return (
      <YesNoControl
        id={question.id}
        label="Response"
        value={value}
        options={options}
        readOnly={readOnly}
        onChange={onChange}
      />
    )
  }

  if (type === 'SELECT') {
    return (
      <ChoiceControl
        id={question.id}
        label="Response"
        options={options}
        value={value}
        readOnly={readOnly}
        onChange={onChange}
      />
    )
  }

  if (type === 'MULTI_SELECT') {
    return (
      <ChoiceControl
        id={question.id}
        label="Select all that apply"
        options={options}
        value={value}
        multiple
        readOnly={readOnly}
        onChange={onChange}
      />
    )
  }

  if (
    type === 'NUMBER' ||
    type === 'TEXT' ||
    type === 'DATE' ||
    type === 'TIME'
  ) {
    return (
      <ScalarControl
        id={question.id}
        label="Response"
        type={type.toLowerCase() as 'number' | 'text' | 'date' | 'time'}
        value={value}
        readOnly={readOnly}
        helpText={helpText}
        onChange={onChange}
      />
    )
  }

  if (type === 'COMPOSITE') {
    const parts = getCompositeParts(question)
    const current = asObject(value)

    if (parts.length === 0) {
      return (
        <p className="assessment-question__unsupported">
          This question has no configured response fields.
        </p>
      )
    }

    // Same rendering and same answer shape for every part, grouped or not:
    // the answer is still { ...current, [key]: nextValue }
    const renderPart = (part: Config, index: number) => {
      const key = String(part.key ?? part.code ?? index)

      return (
        <CompositePart
          key={key}
          questionId={question.id}
          part={part}
          value={current[key]}
          readOnly={readOnly}
          onChange={(nextValue) => onChange({
            ...current,
            [key]: nextValue,
          })}
        />
      )
    }

    const groups = getCompositeGroups(question, parts)

    if (groups) {
      return (
        <div className="assessment-question__composite assessment-question__composite--grouped">
          {groups.map((group) => {
            const titleId = `${question.id}-${group.id}-title`

            return (
              <section
                className="assessment-question__composite-group"
                key={group.id}
                aria-labelledby={titleId}
              >
                <h4
                  className="assessment-question__composite-group-title"
                  id={titleId}
                >
                  {group.title}
                </h4>

                <div className="assessment-question__composite-group-fields">
                  {group.parts.map((part) =>
                    renderPart(part, parts.indexOf(part)),
                  )}
                </div>
              </section>
            )
          })}
        </div>
      )
    }

    return (
      <div className="assessment-question__composite">
        {parts.map((part, index) => renderPart(part, index))}
      </div>
    )
  }

  return (
    <p className="assessment-question__unsupported">
      This question's response type ({type || 'unspecified'}) is not yet
      supported by the assessment interface.
    </p>
  )
}

function QuestionCard({
  question,
  index,
  value,
  onAnswerChange,
  readOnly,
}: {
  question: BackendAssessmentQuestion
  index: number
  value: unknown
  onAnswerChange: (questionId: string, answer: unknown) => void
  readOnly: boolean
}) {
  return (
    <article className="assessment-question">
      <div className="assessment-question__heading">
        <span className="assessment-question__source-number">
          {index + 1}.
        </span>
        <div>
          <p>{question.question}</p>
          {question.isRequired && <small>Required</small>}
        </div>
      </div>

      <QuestionResponse
        question={question}
        value={value}
        readOnly={readOnly}
        onChange={(answer) => onAnswerChange(question.id, answer)}
      />

      {isAnswered(value) && (
        <span className="assessment-question__answered">
          Answer provided
        </span>
      )}
    </article>
  )
}

function FacilityProfile({
  questions,
  answers,
  facility,
  onAnswerChange,
  readOnly,
}: {
  questions: BackendAssessmentQuestion[]
  answers: AnswerMap
  facility?: BackendFacility
  onAnswerChange: (questionId: string, answer: unknown) => void
  readOnly: boolean
}) {
  return (
    <div className="assessment-profile">
      <FacilityDetails facility={facility} />

      {PROFILE_GROUPS.map((group) => {
        const groupQuestions = questions.slice(group.start, group.end)

        if (groupQuestions.length === 0) return null

        return (
          <section className="assessment-profile__group" key={group.title}>
            <header className="assessment-profile__group-header">
              <div>
                <h3>{group.title}</h3>
                <p>{group.description}</p>
              </div>
              <span>{groupQuestions.length} questions</span>
            </header>

            <div className="assessment-profile__questions">
              {groupQuestions.map((question) => {
                const index = questions.findIndex(
                  (entry) => entry.id === question.id,
                )

                return (
                  <QuestionCard
                    key={question.id}
                    question={question}
                    index={index}
                    value={answers[question.id]}
                    onAnswerChange={onAnswerChange}
                    readOnly={readOnly}
                  />
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export default function AssessmentSectionRenderer({
  section,
  answers,
  onAnswerChange,
  facility,
  readOnly = false,
}: AssessmentSectionRendererProps) {
  const questions = [...(section.questions ?? [])]
    .filter((question) => question.isAnswerable)
    .sort((a, b) => a.order - b.order)

  const isFacilityProfile = section.title.trim().toLowerCase() === 'facility profile'

  return (
    <section className="assessment-questionnaire-section">
      <header className="assessment-questionnaire-section__header">
        <h2>{section.title}</h2>
        <span>{questions.length} items</span>
      </header>

      {section.description && (
        <p className="assessment-questionnaire-section__description">
          {section.description}
        </p>
      )}

      {isFacilityProfile ? (
        <FacilityProfile
          questions={questions}
          answers={answers}
          facility={facility}
          onAnswerChange={onAnswerChange}
          readOnly={readOnly}
        />
      ) : (
        <div className="assessment-questionnaire-section__items">
          {questions.map((question, index) => (
            <QuestionCard
              key={question.id}
              question={question}
              index={index}
              value={answers[question.id]}
              onAnswerChange={onAnswerChange}
              readOnly={readOnly}
            />
          ))}
        </div>
      )}
    </section>
  )
}