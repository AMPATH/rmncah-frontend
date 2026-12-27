import { describe, expect, it } from "vitest";

import {
  describeAnswer,
  describeBackendIssue,
  findGaps,
  findIncompleteAnswers,
} from "./assessment-gaps";
import type { BackendAssessmentSection } from "./assessment-backend.types";
import { testSections } from "./assessment-test-data";

const sections: BackendAssessmentSection[] = testSections;
const complete = {
  drugs: { oxytocin: "YES" },
  equipment: { extractor: { available: "YES", sufficient: "YES" } },
  signal: { delivery: { capacity: "YES", performed: "YES" } },
};
const withEquipment = (answer: unknown) => ({ ...complete, equipment: { extractor: answer } });
const withSignal = (answer: unknown) => ({ ...complete, signal: { delivery: answer } });
const details = (answers: Record<string, Record<string, unknown>>) =>
  findGaps(sections, answers).flatMap((section) => section.gaps.flatMap((gap) => gap.details));
const missing = (answers: Record<string, Record<string, unknown>>) =>
  findIncompleteAnswers(sections, answers).flatMap((section) => section.items.map((item) => item.text));

describe("findGaps", () => {
  it("finds nothing when every answer is Yes", () => {
    expect(findGaps(sections, complete)).toEqual([]);
  });

  it("finds plain, equipment and signal function gaps by section", () => {
    const found = findGaps(sections, {
      drugs: { oxytocin: "NO" },
      equipment: { extractor: { available: "YES", sufficient: "NO" } },
      signal: { delivery: { capacity: "NO", capacityReasons: ["SKILLS"], performed: "YES" } },
    });
    expect(found.map((section) => section.sectionTitle)).toEqual(["3. Drugs", "2. Equipment", "6. Signal functions"]);
    expect(found.flatMap((section) => section.gaps.map((gap) => gap.details))).toEqual([
      ["Answered No"],
      ["Enough for one month: No"],
      ["Has the capacity: No (Lack of skills)"],
    ]);
  });

  it("does not repeat that a missing item is also not enough", () => {
    expect(details(withEquipment({ available: "NO", sufficient: "NO" }))).toEqual(["Available: No"]);
  });

  it("does not treat blank answers as gaps", () => {
    expect(details(withEquipment({ available: "YES" }))).toEqual([]);
  });

  it("leaves out questions already recorded as findings", () => {
    expect(findGaps(sections, { ...complete, drugs: { oxytocin: "NO" } }, new Set(["oxytocin"]))).toEqual([]);
  });
});

describe("findIncompleteAnswers", () => {
  it("accepts complete answers and skips display-only questions", () => {
    expect(missing(complete)).toEqual([]);
  });

  it("reports unanswered and half-answered questions", () => {
    expect(missing({ ...complete, drugs: {} })).toEqual(["Parenteral oxytocin"]);
    expect(missing(withEquipment({ available: "YES" }))).toEqual(["Vacuum extractor set: Enough for one month"]);
  });

  it("ignores a part that does not apply", () => {
    expect(missing(withEquipment({ available: "NO", sufficient: null }))).toEqual([]);
  });

  it("asks for the reason when a signal function is answered No", () => {
    expect(missing(withSignal({ capacity: "NO", capacityReasons: [], performed: "YES" }))).toEqual([
      "Assisted vaginal delivery: Reason for no capacity",
    ]);
  });
});

describe("describeBackendIssue", () => {
  it("replaces a question code with the question", () => {
    expect(describeBackendIssue("DR.5", sections)).toEqual({ questionId: "oxytocin", text: "Parenteral oxytocin" });
    expect(describeBackendIssue("EQ.22: Not valid.", sections).text).toBe("Vacuum extractor set: Not valid.");
    expect(describeBackendIssue("Something else", sections)).toEqual({ questionId: null, text: "Something else" });
  });
});

describe("describeAnswer", () => {
  it("uses the words of the form", () => {
    const [drugs, equipment, signal] = sections.map((section) => section.questions[0]);
    expect(describeAnswer(drugs, "NO")).toBe("No");
    expect(describeAnswer(equipment, { available: "YES", sufficient: "NO" })).toBe("Available: Yes\nEnough for one month: No");
    expect(describeAnswer(signal, { capacity: "NO", capacityReasons: ["SKILLS"] })).toBe(
      "Has the capacity: No\nReason for no capacity: Lack of skills",
    );
    expect(describeAnswer(drugs, null)).toBe("No answer was recorded.");
  });
});
