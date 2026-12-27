import type {
  BackendAssessmentQuestion,
  BackendAssessmentSection,
} from "./assessment-backend.types";

// Reads the questionnaire answers to suggest gaps for the mentor to review,
// and to find questions that are not fully answered.

export type AnswersBySection = Record<string, Record<string, unknown>>;

export interface AssessmentGap {
  questionId: string;
  code: string;
  question: string;
  // What is missing, one line per part of the question answered No.
  details: string[];
}

export interface SectionGaps {
  sectionId: string;
  sectionTitle: string;
  gaps: AssessmentGap[];
}

export interface IncompleteAnswer {
  // Null when a problem is not linked to one question.
  questionId: string | null;
  text: string;
}

export interface IncompleteSection {
  sectionId: string;
  sectionTitle: string;
  items: IncompleteAnswer[];
}

interface QuestionPart {
  key: string;
  type: string;
  label: string;
  // This part only applies when the named part is answered Yes.
  yesRequires: string | null;
  options: { value: string; label: string }[];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readOptions(value: unknown): QuestionPart["options"] {
  if (!Array.isArray(value)) return [];
  return value.map(asRecord).map((option) => ({
    value: String(option.value ?? ""),
    label: String(option.label ?? option.value ?? ""),
  }));
}

function responseType(question: BackendAssessmentQuestion): string {
  return String(
    asRecord(question.configuration).responseType ?? question.type,
  ).toUpperCase();
}

function questionParts(question: BackendAssessmentQuestion): QuestionPart[] {
  const config = asRecord(asRecord(question.configuration).config);
  if (!Array.isArray(config.parts)) return [];
  return config.parts.map(asRecord).map((part) => ({
    key: String(part.key ?? ""),
    type: String(part.type ?? "").toUpperCase(),
    label: String(part.label ?? part.key ?? ""),
    yesRequires: typeof part.yesRequires === "string" ? part.yesRequires : null,
    options: readOptions(part.options),
  }));
}

export function hasValue(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === "object") {
    return Object.values(value).some(hasValue);
  }
  return false;
}

function isNo(value: unknown): boolean {
  return value === false || String(value ?? "").trim().toUpperCase() === "NO";
}

// The reasons a part was answered No, stored under "<part key>Reasons".
function reasonPart(parts: QuestionPart[], key: string) {
  return parts.find((part) => part.key === `${key}Reasons`);
}

function answerableQuestions(section: BackendAssessmentSection) {
  return section.questions
    .filter((question) => question.isAnswerable)
    .sort((a, b) => a.order - b.order);
}

function gapDetails(question: BackendAssessmentQuestion, answer: unknown): string[] {
  const type = responseType(question);
  if (type === "YES_NO") return isNo(answer) ? ["Answered No"] : [];
  if (type !== "COMPOSITE") return [];

  const answers = asRecord(answer);
  const parts = questionParts(question);

  return parts
    .filter(
      (part) =>
        part.type === "YES_NO" &&
        isNo(answers[part.key]) &&
        // "Not enough stock" says nothing new about an item that is missing.
        !(part.yesRequires && isNo(answers[part.yesRequires])),
    )
    .map((part) => {
      const reasons = reasonPart(parts, part.key);
      const chosen = reasons ? answers[reasons.key] : null;
      const labels = Array.isArray(chosen)
        ? chosen.map(
            (value) =>
              reasons?.options.find((option) => option.value === String(value))?.label ??
              String(value),
          )
        : [];
      return `${part.label}: No${labels.length > 0 ? ` (${labels.join(", ")})` : ""}`;
    });
}

// Gaps in the answers, by section, without the questions already recorded.
export function findGaps(
  sections: BackendAssessmentSection[],
  answers: AnswersBySection,
  recordedQuestionIds: Set<string> = new Set(),
): SectionGaps[] {
  return sections
    .map((section) => ({
      sectionId: section.id,
      sectionTitle: section.title,
      gaps: answerableQuestions(section)
        .filter((question) => !recordedQuestionIds.has(question.id))
        .map((question) => ({
          questionId: question.id,
          code: question.code,
          question: question.question.trim(),
          details: gapDetails(question, answers[section.id]?.[question.id]),
        }))
        .filter((gap) => gap.details.length > 0),
    }))
    .filter((section) => section.gaps.length > 0);
}

function incompleteText(question: BackendAssessmentQuestion, answer: unknown): string[] {
  const name = question.question.trim();
  if (!hasValue(answer)) return question.isRequired ? [name] : [];
  if (responseType(question) !== "COMPOSITE") return [];

  const answers = asRecord(answer);
  const parts = questionParts(question);

  return parts
    .filter((part) => part.type === "YES_NO")
    .flatMap((part) => {
      if (!hasValue(answers[part.key])) {
        const notApplicable = part.yesRequires && isNo(answers[part.yesRequires]);
        return notApplicable ? [] : [`${name}: ${part.label}`];
      }
      const reasons = reasonPart(parts, part.key);
      return reasons && isNo(answers[part.key]) && !hasValue(answers[reasons.key])
        ? [`${name}: ${reasons.label}`]
        : [];
    });
}

// Required questions without an answer, and questions answered only in part.
export function findIncompleteAnswers(
  sections: BackendAssessmentSection[],
  answers: AnswersBySection,
): IncompleteSection[] {
  return sections
    .map((section) => ({
      sectionId: section.id,
      sectionTitle: section.title,
      items: answerableQuestions(section).flatMap((question) =>
        incompleteText(question, answers[section.id]?.[question.id]).map((text) => ({
          questionId: question.id,
          text,
        })),
      ),
    }))
    .filter((section) => section.items.length > 0);
}

// Replaces a question code from the backend ("DR.1" or "EQ.1: ...") with the
// question itself, since the codes are not shown on the form.
export function describeBackendIssue(
  issue: string,
  sections: BackendAssessmentSection[],
): IncompleteAnswer {
  const [code, ...rest] = issue.split(": ");
  const question = sections
    .flatMap((section) => section.questions)
    .find((item) => item.code === code.trim());
  if (!question) return { questionId: null, text: issue };
  return {
    questionId: question.id,
    text: [question.question.trim(), ...rest].join(": "),
  };
}

function answerText(value: unknown, options: QuestionPart["options"]): string {
  if (Array.isArray(value)) {
    return value.map((item) => answerText(item, options)).join(", ");
  }
  const text = String(value);
  if (/^(yes|true)$/i.test(text)) return "Yes";
  if (/^(no|false)$/i.test(text)) return "No";
  return options.find((option) => option.value === text)?.label ?? text;
}

// An answer in the words of the form, one line per answered part.
export function describeAnswer(
  question: BackendAssessmentQuestion | undefined,
  answer: unknown,
): string {
  if (!hasValue(answer)) return "No answer was recorded.";

  const parts = question ? questionParts(question) : [];
  if (parts.length > 0) {
    const answers = asRecord(answer);
    return parts
      .filter((part) => hasValue(answers[part.key]))
      .map((part) => `${part.label}: ${answerText(answers[part.key], part.options)}`)
      .join("\n");
  }

  return answerText(answer, readOptions(asRecord(question?.configuration).options));
}
