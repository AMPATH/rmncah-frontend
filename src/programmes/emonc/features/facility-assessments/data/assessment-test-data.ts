import type { BackendAssessmentQuestion, BackendAssessmentSection } from "./assessment-backend.types";

// A short questionnaire with the same structure as the real one, for tests.

function question(
  sectionId: string,
  id: string,
  code: string,
  text: string,
  configuration: Record<string, unknown>,
  isAnswerable = true,
): BackendAssessmentQuestion {
  return {
    id, sectionId, code, question: text, type: "NUMBER_GROUP", order: 1,
    isRequired: isAnswerable, isAnswerable, configuration,
  };
}

function section(id: string, title: string, order: number, questions: BackendAssessmentQuestion[]): BackendAssessmentSection {
  return { id, templateId: "template", code: id, title, description: null, order, isRequired: true, isActive: true, questions };
}

const yesNo = (key: string, label: string, yesRequires?: string) => ({ key, label, type: "YES_NO", isScored: true, yesRequires });

export const testSections: BackendAssessmentSection[] = [
  section("drugs", "3. Drugs", 1, [
    question("drugs", "oxytocin", "DR.5", "Parenteral oxytocin", {
      responseType: "YES_NO", helpText: "Only score YES if cold chain is maintained.",
    }),
    {
      ...question("drugs", "other", "DR.O", "Other drugs", { responseType: "TEXT" }),
      isRequired: false,
    },
    question("drugs", "total", "DR.T", "Total score", { responseType: "UNRESOLVED" }, false),
  ]),
  section("equipment", "2. Equipment", 2, [
    question("equipment", "extractor", "EQ.22", "Vacuum extractor set", {
      responseType: "COMPOSITE",
      config: { parts: [yesNo("available", "Available"), yesNo("sufficient", "Enough for one month", "available")] },
    }),
  ]),
  section("signal", "6. Signal functions", 3, [
    question("signal", "delivery", "SF.6", "Assisted vaginal delivery", {
      responseType: "COMPOSITE",
      config: {
        parts: [
          yesNo("capacity", "Has the capacity"),
          { key: "capacityReasons", label: "Reason for no capacity", type: "MULTI_SELECT", options: [{ value: "SKILLS", label: "Lack of skills" }] },
          yesNo("performed", "Performed"),
          { key: "performedReasons", label: "Reason not performed", type: "MULTI_SELECT", options: [] },
        ],
      },
    }),
  ]),
];
