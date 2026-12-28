import type {
  BackendAssessmentQuestion,
  BackendAssessmentSection,
  MentorAssignedFacility,
} from "../data/assessment-backend.types";

type AnswerValue = unknown;
type AnswerMap = Record<string, AnswerValue>;
type Config = Record<string, unknown>;

interface AssessmentSectionRendererProps {
  section: BackendAssessmentSection;
  answers: AnswerMap;
  onAnswerChange: (questionId: string, answer: AnswerValue) => void;
  facility?: MentorAssignedFacility;
  readOnly?: boolean;
}

interface Choice {
  value: string;
  label: string;
}

interface ProfileGroup {
  title: string;
  description: string;
  start: number;
  end: number;
}

interface CompositeGroup {
  id: string;
  title: string;
  parts: Config[];
}

const PROFILE_GROUPS: ProfileGroup[] = [
  {
    title: "Facility classification",
    description: "Confirm the facility type and location details.",
    start: 0,
    end: 3,
  },
  {
    title: "Assessment details",
    description:
      "Record when the assessment is conducted and the period under review.",
    start: 3,
    end: 7,
  },
  {
    title: "Essential service information",
    description: "Record the availability and delivery of relevant services.",
    start: 7,
    end: 11,
  },
  {
    title: "Guidelines and protocols",
    description:
      "Confirm which guidelines and clinical protocols are available at the facility.",
    start: 11,
    end: 17,
  },
];

/**
 * Returns today's date using the Africa/Nairobi timezone.
 * This avoids UTC and browser-timezone date shifts.
 */
function getKenyaDateInputValue(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Unable to determine the current Kenya date.");
  }

  return `${year}-${month}-${day}`;
}

function asObject(value: unknown): Config {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Config)
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function getChoices(value: unknown): Choice[] {
  return asArray(value).flatMap((item): Choice[] => {
    if (typeof item === "string" || typeof item === "number") {
      return [{ value: String(item), label: String(item) }];
    }

    const option = asObject(item);
    const optionValue = option.value ?? option.code ?? option.id;
    const optionLabel =
      option.label ?? option.name ?? option.title ?? optionValue;

    if (optionValue === undefined || optionValue === null) return [];

    return [
      {
        value: String(optionValue),
        label: String(optionLabel),
      },
    ];
  });
}

function getQuestionConfig(question: BackendAssessmentQuestion): Config {
  return asObject(question.configuration);
}

function getResponseType(question: BackendAssessmentQuestion): string {
  const configuration = getQuestionConfig(question);

  return String(
    configuration.responseType ?? question.type ?? "",
  ).toUpperCase();
}

function getOptions(question: BackendAssessmentQuestion): Choice[] {
  return getChoices(getQuestionConfig(question).options);
}

function getCompositeParts(question: BackendAssessmentQuestion): Config[] {
  const configuration = getQuestionConfig(question);
  const nestedConfig = asObject(configuration.config);

  return asArray(nestedConfig.parts).map(asObject);
}

function getDisplayLabel(part: Config, fallback: string): string {
  return String(part.label ?? part.title ?? part.question ?? fallback);
}

function readText(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === "string" && value.trim() !== "") {
      return value.trim();
    }
  }

  return undefined;
}

function getPartKey(part: Config, fallback: string): string {
  return String(part.key ?? part.code ?? fallback);
}

function getPartGroupLabel(part: Config): string | undefined {
  if (part.group !== null && typeof part.group === "object") {
    const group = asObject(part.group);

    return readText(
      group.label,
      group.title,
      group.name,
      group.key,
      group.code,
    );
  }

  return readText(
    part.groupLabel,
    part.groupTitle,
    part.groupName,
    part.group,
    part.groupKey,
  );
}

function findRepeatingBlockSize(labels: string[]): number | null {
  const total = labels.length;

  for (let size = 3; size <= total / 2; size += 1) {
    if (total % size !== 0) continue;

    if (labels.every((label, index) => label === labels[index % size])) {
      return size;
    }
  }

  return null;
}

function getCompositeGroups(
  question: BackendAssessmentQuestion,
  parts: Config[],
): CompositeGroup[] | null {
  if (parts.length < 2) return null;

  const nestedConfig = asObject(getQuestionConfig(question).config);
  const declared = asArray(nestedConfig.groups).map(asObject);

  if (declared.length > 1) {
    const partsByKey = new Map<string, Config>();

    parts.forEach((part, index) => {
      partsByKey.set(getPartKey(part, String(index)), part);
    });

    const groups = declared
      .map((group, index): CompositeGroup => {
        const keys = asArray(
          group.parts ?? group.partKeys ?? group.fields ?? group.keys,
        ).map((item) => {
          if (item !== null && typeof item === "object") {
            const entry = asObject(item);
            return String(entry.key ?? entry.code ?? "");
          }

          return String(item);
        });

        return {
          id: `group-${index + 1}`,
          title:
            readText(group.label, group.title, group.name) ??
            `Group ${index + 1}`,
          parts: keys
            .map((key) => partsByKey.get(key))
            .filter((part): part is Config => part !== undefined),
        };
      })
      .filter((group) => group.parts.length > 0);

    const covered = groups.reduce((sum, group) => sum + group.parts.length, 0);

    if (groups.length > 1 && covered === parts.length) {
      return groups;
    }
  }

  const partGroupLabels = parts.map(getPartGroupLabel);

  if (partGroupLabels.every((label) => label !== undefined)) {
    const order: string[] = [];
    const buckets = new Map<string, Config[]>();

    parts.forEach((part, index) => {
      const label = partGroupLabels[index] as string;

      if (!buckets.has(label)) {
        buckets.set(label, []);
        order.push(label);
      }

      buckets.get(label)?.push(part);
    });

    if (order.length > 1 && order.length < parts.length) {
      return order.map((label, index) => ({
        id: `group-${index + 1}`,
        title: label,
        parts: buckets.get(label) ?? [],
      }));
    }
  }

  const labels = parts.map((part, index) =>
    getDisplayLabel(part, getPartKey(part, String(index)))
      .trim()
      .toLowerCase(),
  );

  const blockSize = findRepeatingBlockSize(labels);

  if (blockSize !== null) {
    const groupCount = parts.length / blockSize;

    return Array.from({ length: groupCount }, (_, index): CompositeGroup => ({
      id: `group-${index + 1}`,
      title: `Group ${index + 1}`,
      parts: parts.slice(index * blockSize, (index + 1) * blockSize),
    }));
  }

  return null;
}

function isAnswered(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;

  return true;
}

function getInputValue(value: unknown, type: "date" | "time"): string {
  if (value === null || value === undefined) return "";

  const raw = String(value);

  if (type === "date") {
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
    return match?.[1] ?? raw;
  }

  const match = raw.match(/(\d{2}:\d{2})/);
  return match?.[1] ?? raw;
}

function FacilityDetails({ facility }: { facility?: MentorAssignedFacility }) {
  if (!facility) return null;

  return (
    <section
      className="assessment-profile-details"
      aria-label="Selected facility details"
    >
      <div className="assessment-profile-details__heading">
        <div>
          <h3>Selected facility</h3>
          <p>Facility assigned to your EmONC mentorship account.</p>
        </div>
        <span>Assigned facility</span>
      </div>

      <div className="assessment-profile-details__grid">
        <div className="assessment-profile-details__item">
          <span>Facility name</span>
          <strong>{facility.name}</strong>
        </div>
        {facility.mflCode && (
          <div className="assessment-profile-details__item">
            <span>MFL code</span>
            <strong>{facility.mflCode}</strong>
          </div>
        )}
      </div>
    </section>
  );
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
  id: string;
  label: string;
  options: Choice[];
  value: unknown;
  onChange: (value: unknown) => void;
  multiple?: boolean;
  readOnly?: boolean;
}) {
  if (multiple) {
    const selected = Array.isArray(value) ? value.map(String) : [];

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
                    : selected.filter((item) => item !== option.value);

                  onChange(next);
                }}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <div className="assessment-question__response">
      <label htmlFor={id}>{label}</label>

      <select
        id={id}
        value={value === null || value === undefined ? "" : String(value)}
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
  );
}

function YesNoControl({
  id,
  label,
  value,
  onChange,
  options,
  readOnly = false,
}: {
  id: string;
  label: string;
  value: unknown;
  onChange: (value: unknown) => void;
  options: Choice[];
  readOnly?: boolean;
}) {
  const choices =
    options.length > 0
      ? options
      : [
          { value: "YES", label: "Yes" },
          { value: "NO", label: "No" },
        ];

  return (
    <fieldset className="assessment-question__response">
      <legend>{label}</legend>

      <div className="assessment-question__choices">
        {choices.map((option) => {
          const selected =
            String(value ?? "").toUpperCase() === option.value.toUpperCase();

          return (
            <label
              className={`assessment-question__choice${selected ? " is-selected" : ""}`}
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
          );
        })}
      </div>
    </fieldset>
  );
}

function ScalarControl({
  id,
  label,
  type,
  value,
  onChange,
  readOnly = false,
  helpText,
  minDate,
}: {
  id: string;
  label: string;
  type: "text" | "number" | "date" | "time";
  value: unknown;
  onChange: (value: unknown) => void;
  readOnly?: boolean;
  helpText?: string;
  minDate?: string;
}) {
  const inputValue =
    type === "date" || type === "time"
      ? getInputValue(value, type)
      : value === null || value === undefined
        ? ""
        : String(value);

  return (
    <div className="assessment-question__response">
      <label htmlFor={id}>{label}</label>

      <input
        id={id}
        type={type}
        value={inputValue}
        disabled={readOnly}
        min={type === "number" ? 0 : type === "date" ? minDate : undefined}
        onChange={(event) => {
          const raw = event.target.value;

          if (raw === "") {
            onChange(null);
          } else if (type === "number") {
            onChange(Number(raw));
          } else {
            onChange(raw);
          }
        }}
      />

      {helpText && <small>{helpText}</small>}
    </div>
  );
}

function CompositePart({
  questionId,
  part,
  value,
  onChange,
  readOnly,
}: {
  questionId: string;
  part: Config;
  value: unknown;
  onChange: (value: unknown) => void;
  readOnly: boolean;
}) {
  const key = String(part.key ?? part.code ?? "");

  if (!key) return null;

  const label = getDisplayLabel(part, key);
  const type = String(part.type ?? "").toUpperCase();
  const options = getChoices(part.options);
  const id = `${questionId}-${key}`;

  if (type === "YES_NO") {
    return (
      <YesNoControl
        id={id}
        label={label}
        value={value}
        options={options}
        readOnly={readOnly}
        onChange={onChange}
      />
    );
  }

  if (type === "SELECT") {
    return (
      <ChoiceControl
        id={id}
        label={label}
        options={options}
        value={value}
        readOnly={readOnly}
        onChange={onChange}
      />
    );
  }

  if (type === "MULTI_SELECT") {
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
    );
  }

  if (
    type === "NUMBER" ||
    type === "TEXT" ||
    type === "DATE" ||
    type === "TIME"
  ) {
    return (
      <ScalarControl
        id={id}
        label={label}
        type={type.toLowerCase() as "number" | "text" | "date" | "time"}
        value={value}
        readOnly={readOnly}
        onChange={onChange}
      />
    );
  }

  return (
    <div className="assessment-question__response">
      <label htmlFor={id}>{label}</label>

      <textarea
        id={id}
        value={typeof value === "string" ? value : ""}
        disabled={readOnly}
        onChange={(event) => onChange(event.target.value || null)}
      />
    </div>
  );
}

function QuestionResponse({
  question,
  value,
  onChange,
  readOnly,
  minDate,
  inEquipmentSection = false,
}: {
  question: BackendAssessmentQuestion;
  value: unknown;
  onChange: (value: unknown) => void;
  readOnly: boolean;
  minDate?: string;
  inEquipmentSection?: boolean;
}) {
  const configuration = getQuestionConfig(question);
  const type = getResponseType(question);
  const options = getOptions(question);

  const helpText =
    typeof configuration.helpText === "string"
      ? configuration.helpText
      : undefined;

  if (type === "YES_NO") {
    return (
      <YesNoControl
        id={question.id}
        label="Response"
        value={value}
        options={options}
        readOnly={readOnly}
        onChange={onChange}
      />
    );
  }

  if (type === "SELECT") {
    return (
      <ChoiceControl
        id={question.id}
        label="Response"
        options={options}
        value={value}
        readOnly={readOnly}
        onChange={onChange}
      />
    );
  }

  if (type === "MULTI_SELECT") {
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
    );
  }

  if (
    type === "NUMBER" ||
    type === "TEXT" ||
    type === "DATE" ||
    type === "TIME"
  ) {
    return (
      <ScalarControl
        id={question.id}
        label="Response"
        type={type.toLowerCase() as "number" | "text" | "date" | "time"}
        value={value}
        readOnly={readOnly}
        helpText={helpText}
        minDate={minDate}
        onChange={onChange}
      />
    );
  }

  if (type === "COMPOSITE") {
    const parts = getCompositeParts(question);
    const current = asObject(value);

    if (parts.length === 0) {
      return (
        <p className="assessment-question__unsupported">
          This question has no configured response fields.
        </p>
      );
    }

    const applyDependency =
      inEquipmentSection ||
      question.question.toLowerCase().includes("equipment and supplies");

    const hasLabel = (part: Config | undefined, label: string) =>
      part !== undefined &&
      getDisplayLabel(part, "").trim().toLowerCase() === label;

    const getKey = (part: Config) =>
      String(part.key ?? part.code ?? parts.indexOf(part));

    const prerequisiteOf = (part: Config) => {
      const label = getDisplayLabel(part, "").trim().toLowerCase();
      const start = label.startsWith("reason if did not have the capacity")
        ? "in the last 24 hours"
        : label.startsWith("reason if did not perform")
          ? "in the last three months"
          : null;

      return start
        ? parts.find((other) =>
            getDisplayLabel(other, "").trim().toLowerCase().startsWith(start),
          )
        : undefined;
    };

    const renderPart = (part: Config, siblings: Config[]) => {
      const key = getKey(part);
      const prerequisite = prerequisiteOf(part);
      const answer = prerequisite
        ? String(current[getKey(prerequisite)] ?? "").toUpperCase()
        : "";
      const reasonLocked = prerequisite !== undefined && answer !== "NO";
      const position = siblings.indexOf(part);
      const previous = siblings[position - 1];
      const next = siblings[position + 1];

      const isDependent =
        applyDependency &&
        hasLabel(part, "enough for current caseload for at least one month") &&
        hasLabel(previous, "available and functional");

      const isLocked =
        isDependent &&
        String(current[getKey(previous)] ?? "").toUpperCase() !== "YES";

      return (
        <div key={key}>
          <CompositePart
            questionId={question.id}
            part={part}
            value={current[key]}
            readOnly={readOnly || isLocked || reasonLocked}
            onChange={(nextValue) => {
              const updated: Record<string, unknown> = {
                ...current,
                [key]: nextValue,
              };

              if (
                applyDependency &&
                hasLabel(part, "available and functional") &&
                hasLabel(
                  next,
                  "enough for current caseload for at least one month",
                ) &&
                String(nextValue).toUpperCase() !== "YES"
              ) {
                updated[getKey(next)] = null;
              }

              parts.forEach((other) => {
                if (
                  prerequisiteOf(other) === part &&
                  String(nextValue).toUpperCase() !== "NO"
                ) {
                  updated[getKey(other)] = null;
                }
              });

              onChange(updated);
            }}
          />
          {reasonLocked && answer === "YES" && (
            <small
              style={{
                display: "block",
                marginTop: "0.5rem",
                color: "var(--cds-text-error, #da1e28)",
                fontFamily: "'IBM Plex Sans', sans-serif",
                fontSize: "0.875rem",
              }}
            >
              Not applicable: the answer above is Yes.
            </small>
          )}
          {isLocked &&
            String(current[getKey(previous)] ?? "").toUpperCase() === "NO" && (
              <small
                style={{
                  display: "block",
                  marginTop: "0.5rem",
                  color: "var(--cds-text-error, #da1e28)",
                  fontFamily: "'IBM Plex Sans', sans-serif",
                  fontSize: "0.875rem",
                }}
              >
                Not applicable: the item is not available and functional.
              </small>
            )}
        </div>
      );
    };

    const groups = getCompositeGroups(question, parts);

    if (groups) {
      return (
        <div className="assessment-question__composite assessment-question__composite--grouped">
          {groups.map((group) => {
            const titleId = `${question.id}-${group.id}-title`;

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
                  {group.parts.map((part) => renderPart(part, group.parts))}
                </div>
              </section>
            );
          })}
        </div>
      );
    }

    return (
      <div className="assessment-question__composite">
        {parts.map((part) => renderPart(part, parts))}
      </div>
    );
  }

  return (
    <p className="assessment-question__unsupported">
      This question's response type ({type || "unspecified"}) is not yet
      supported by the assessment interface.
    </p>
  );
}

function QuestionCard({
  question,
  index,
  value,
  onAnswerChange,
  readOnly,
  minDate,
  inEquipmentSection,
  note,
}: {
  note?: string;
  question: BackendAssessmentQuestion;
  index: number;
  inEquipmentSection?: boolean;
  value: unknown;
  onAnswerChange: (questionId: string, answer: unknown) => void;
  readOnly: boolean;
  minDate?: string;
}) {
  // Number, text and date fields already show their own help text.
  const helpText = ["NUMBER", "TEXT", "DATE", "TIME"].includes(
    getResponseType(question),
  )
    ? undefined
    : readText(getQuestionConfig(question).helpText);

  return (
    <article
      className="assessment-question"
      id={`question-${question.id}`}
      tabIndex={-1}
    >
      <div className="assessment-question__heading">
        <span className="assessment-question__source-number">{index + 1}.</span>

        <div>
          <p>
            {question.question}
            {!question.isRequired && (
              <span className="assessment-question__optional"> (optional)</span>
            )}
          </p>
          {question.isRequired && <small>Required</small>}
          {helpText && (
            <p className="assessment-question__instruction">{helpText}</p>
          )}
        </div>
      </div>

      <QuestionResponse
        question={question}
        inEquipmentSection={inEquipmentSection}
        value={value}
        readOnly={readOnly}
        minDate={minDate}
        onChange={(answer) => onAnswerChange(question.id, answer)}
      />

      {note && (
        <small
          style={{
            display: "block",
            marginTop: "0.5rem",
            color: "var(--cds-text-error, #da1e28)",
            fontFamily: "'IBM Plex Sans', sans-serif",
            fontSize: "0.875rem",
          }}
        >
          {note}
        </small>
      )}

      {isAnswered(value) && (
        <span className="assessment-question__answered">Answer provided</span>
      )}
    </article>
  );
}

function FacilityProfile({
  questions,
  answers,
  facility,
  onAnswerChange,
  readOnly,
}: {
  questions: BackendAssessmentQuestion[];
  answers: AnswerMap;
  facility?: MentorAssignedFacility;
  onAnswerChange: (questionId: string, answer: unknown) => void;
  readOnly: boolean;
}) {
  const minimumAssessmentDate = getKenyaDateInputValue();

  const findQuestion = (start: string) =>
    questions.find((entry) =>
      entry.question.trim().toLowerCase().startsWith(start),
    );
  const careQuestion = findQuestion(
    "does this facility provide post abortion care",
  );
  const areaQuestion = findQuestion("if yes, in which service area");
  const otherQuestion = findQuestion("other service area");

  const otherValue = areaQuestion
    ? getOptions(areaQuestion).find(
        (option) => option.label.trim().toLowerCase() === "other",
      )?.value
    : undefined;

  const isYes = (value: unknown) => String(value ?? "").toUpperCase() === "YES";
  const hasOther = (value: unknown) =>
    Array.isArray(value) && value.includes(otherValue);

  const providesCare = careQuestion ? isYes(answers[careQuestion.id]) : false;
  const lockedIds = new Set<string>();

  if (areaQuestion && !providesCare) lockedIds.add(areaQuestion.id);

  if (
    otherQuestion &&
    (!providesCare || !areaQuestion || !hasOther(answers[areaQuestion.id]))
  ) {
    lockedIds.add(otherQuestion.id);
  }

  const handleProfileChange = (questionId: string, answer: unknown) => {
    onAnswerChange(questionId, answer);

    if (questionId === careQuestion?.id && !isYes(answer)) {
      if (areaQuestion) onAnswerChange(areaQuestion.id, null);
      if (otherQuestion) onAnswerChange(otherQuestion.id, null);
    }

    if (questionId === areaQuestion?.id && otherQuestion && !hasOther(answer)) {
      onAnswerChange(otherQuestion.id, null);
    }
  };

  return (
    <div className="assessment-profile">
      <FacilityDetails facility={facility} />

      {PROFILE_GROUPS.map((group) => {
        const groupQuestions = questions.slice(group.start, group.end);

        if (groupQuestions.length === 0) return null;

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
                );

                return (
                  <QuestionCard
                    key={question.id}
                    question={question}
                    index={index}
                    value={answers[question.id]}
                    onAnswerChange={handleProfileChange}
                    readOnly={readOnly || lockedIds.has(question.id)}
                    note={
                      lockedIds.has(question.id) &&
                      careQuestion &&
                      String(answers[careQuestion.id] ?? "").toUpperCase() ===
                        "NO"
                        ? "Not applicable: post abortion care services are not provided."
                        : undefined
                    }
                    minDate={
                      question.code === "PROF.DATE"
                        ? minimumAssessmentDate
                        : undefined
                    }
                  />
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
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
    .sort((a, b) => a.order - b.order);

  const isFacilityProfile =
    section.title.trim().toLowerCase() === "facility profile";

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
              inEquipmentSection={section.title
                .toLowerCase()
                .includes("equipment and supplies")}
            />
          ))}
        </div>
      )}
    </section>
  );
}
