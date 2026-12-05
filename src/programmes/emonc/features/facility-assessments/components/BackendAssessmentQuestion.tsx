
import type { BackendAssessmentQuestion } from '../data/assessment-backend.types'

type AnswerValue =
  | string
  | number
  | boolean
  | string[]
  | Record<string, unknown>
  | null
  | undefined

interface Option {
  value: string
  label: string
}

interface CompositePart {
  key: string
  type: string
  label?: string
  groupLabel?: string
  isRequired?: boolean
  options?: unknown[]
  [key: string]: unknown
}

interface CompositePartGroup {
  key: string
  label: string
  parts: CompositePart[]
}

interface BackendAssessmentQuestionProps {
  question: BackendAssessmentQuestion
  value: AnswerValue
  onChange: (value: AnswerValue) => void
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

function getOptions(value: unknown): Option[] {
  if (!Array.isArray(value)) return []

  return value.flatMap((option): Option[] => {
    if (typeof option === 'string') {
      return [{ value: option, label: option }]
    }

    const record = asRecord(option)
    const optionValue = record.value ?? record.code ?? record.id
    const label = record.label ?? record.name ?? optionValue

    if (
      typeof optionValue !== 'string' &&
      typeof optionValue !== 'number'
    ) {
      return []
    }

    return [{
      value: String(optionValue),
      label: String(label),
    }]
  })
}

function getQuestionOptions(
  configuration: Record<string, unknown>,
): Option[] {
  const nested = asRecord(configuration.config)

  return getOptions(
    configuration.options ?? nested.options,
  )
}

function getCompositeParts(
  configuration: Record<string, unknown>,
): CompositePart[] {
  const nested = asRecord(configuration.config)
  const parts = nested.parts ?? configuration.parts

  if (!Array.isArray(parts)) return []

  return parts.flatMap((part): CompositePart[] => {
    const record = asRecord(part)

    if (
      typeof record.key !== 'string' ||
      typeof record.type !== 'string'
    ) {
      return []
    }

    return [{
      ...record,
      key: record.key,
      type: record.type,
      label: typeof record.label === 'string'
        ? record.label
        : record.key,
      groupLabel: typeof record.groupLabel === 'string'
        ? record.groupLabel.trim()
        : '',
    }]
  })
}

/**
 * Groups composite parts by their groupLabel.
 *
 * Parts without a groupLabel are collected into one
 * ungrouped group rather than creating one card per field.
 *
 * Map preserves the original order of groups and fields.
 */
function getCompositePartGroups(
  parts: CompositePart[],
): CompositePartGroup[] {
  const groups = new Map<string, CompositePartGroup>()

  parts.forEach((part) => {
    const label = part.groupLabel?.trim() ?? ''
    const key = label || '__ungrouped__'

    let group = groups.get(key)

    if (!group) {
      group = {
        key,
        label,
        parts: [],
      }

      groups.set(key, group)
    }

    group.parts.push(part)
  })

  return Array.from(groups.values())
}

function FieldLabel({
  children,
  required,
}: {
  children: React.ReactNode
  required?: boolean
}) {
  return (
    <span className="backend-assessment-question__label">
      {children}
      {required && <span aria-hidden="true"> *</span>}
    </span>
  )
}

function YesNoInput({
  name,
  value,
  onChange,
}: {
  name: string
  value: AnswerValue
  onChange: (value: string) => void
}) {
  return (
    <div className="backend-assessment-question__choices">
      {[
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No' },
      ].map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  )
}

function SelectInput({
  name,
  options,
  value,
  onChange,
  multiple = false,
}: {
  name: string
  options: Option[]
  value: AnswerValue
  onChange: (value: AnswerValue) => void
  multiple?: boolean
}) {
  if (multiple) {
    const selected = Array.isArray(value)
      ? value.filter(
          (item): item is string => typeof item === 'string',
        )
      : []

    return (
      <div className="backend-assessment-question__options">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="checkbox"
              name={name}
              value={option.value}
              checked={selected.includes(option.value)}
              onChange={(event) => {
                onChange(
                  event.target.checked
                    ? [...selected, option.value]
                    : selected.filter(
                        (item) => item !== option.value,
                      ),
                )
              }}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    )
  }

  return (
    <select
      name={name}
      value={typeof value === 'string' ? value : ''}
      onChange={(event) => onChange(event.target.value || null)}
    >
      <option value="">Select an option</option>

      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

function CompositePartInput({
  questionId,
  part,
  value,
  onChange,
}: {
  questionId: string
  part: CompositePart
  value: AnswerValue
  onChange: (value: AnswerValue) => void
}) {
  const type = part.type.toUpperCase()
  const options = getOptions(part.options)
  const name = `${questionId}-${part.key}`

  return (
    <fieldset className="backend-assessment-question__part">
      <legend>
        <FieldLabel required={part.isRequired}>
          {part.label ?? part.key}
        </FieldLabel>
      </legend>

      {type === 'YES_NO' && (
        <YesNoInput
          name={name}
          value={value}
          onChange={onChange}
        />
      )}

      {type === 'MULTI_SELECT' && (
        <SelectInput
          name={name}
          options={options}
          value={value}
          onChange={onChange}
          multiple
        />
      )}

      {type === 'SELECT' && (
        <SelectInput
          name={name}
          options={options}
          value={value}
          onChange={onChange}
        />
      )}

      {type === 'NUMBER' && (
        <input
          type="number"
          min="0"
          step="1"
          value={typeof value === 'number' ? value : ''}
          onChange={(event) =>
            onChange(
              event.target.value === ''
                ? null
                : Number(event.target.value),
            )
          }
        />
      )}

      {type === 'TEXT' && (
        <input
          type="text"
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value)}
        />
      )}

      {![
        'YES_NO',
        'MULTI_SELECT',
        'SELECT',
        'NUMBER',
        'TEXT',
      ].includes(type) && (
        <p role="alert">
          Unsupported composite field type: {part.type}
        </p>
      )}
    </fieldset>
  )
}

export default function BackendAssessmentQuestion({
  question,
  value,
  onChange,
}: BackendAssessmentQuestionProps) {
  const configuration = asRecord(question.configuration)
  const type = question.type.toUpperCase()
  const options = getQuestionOptions(configuration)

  if (!question.isAnswerable || type === 'UNRESOLVED') {
    return null
  }

  const current = asRecord(value)
  const parts = getCompositeParts(configuration)
  const partGroups = getCompositePartGroups(parts)

  function updatePart(
    key: string,
    nextValue: AnswerValue,
  ) {
    onChange({
      ...current,
      [key]: nextValue,
    })
  }

  return (
    <article className="backend-assessment-question">
      <div className="backend-assessment-question__heading">
        <p>{question.question}</p>

        {question.isRequired && (
          <span className="backend-assessment-question__required">
            Required
          </span>
        )}
      </div>

      {typeof configuration.helpText === 'string' &&
        configuration.helpText.length > 0 && (
          <p className="backend-assessment-question__help">
            {configuration.helpText}
          </p>
        )}

      <div className="backend-assessment-question__response">
        {type === 'YES_NO' && (
          <YesNoInput
            name={question.id}
            value={value}
            onChange={onChange}
          />
        )}

        {type === 'NUMBER' && (
          <input
            type="number"
            min="0"
            step="1"
            value={typeof value === 'number' ? value : ''}
            onChange={(event) =>
              onChange(
                event.target.value === ''
                  ? null
                  : Number(event.target.value),
              )
            }
          />
        )}

        {type === 'TEXT' && (
          <textarea
            rows={3}
            value={typeof value === 'string' ? value : ''}
            onChange={(event) => onChange(event.target.value)}
          />
        )}

        {type === 'SELECT' && (
          <SelectInput
            name={question.id}
            options={options}
            value={value}
            onChange={onChange}
          />
        )}

        {type === 'MULTI_SELECT' && (
          <SelectInput
            name={question.id}
            options={options}
            value={value}
            onChange={onChange}
            multiple
          />
        )}

        {type === 'COMPOSITE' && (
          <div className="backend-assessment-question__parts">
            {partGroups.map((group) => (
              <div
                className="backend-assessment-question__group"
                key={group.key}
              >
                {group.label && (
                  <h4 className="backend-assessment-question__group-title">
                    {group.label}
                  </h4>
                )}

                <div className="backend-assessment-question__group-fields">
                  {group.parts.map((part) => (
                    <CompositePartInput
                      key={part.key}
                      questionId={question.id}
                      part={part}
                      value={current[part.key] as AnswerValue}
                      onChange={(nextValue) =>
                        updatePart(part.key, nextValue)
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {![
          'YES_NO',
          'NUMBER',
          'TEXT',
          'SELECT',
          'MULTI_SELECT',
          'COMPOSITE',
          'UNRESOLVED',
        ].includes(type) && (
          <p role="alert">
            Unsupported backend question type: {question.type}
          </p>
        )}
      </div>
    </article>
  )
}
