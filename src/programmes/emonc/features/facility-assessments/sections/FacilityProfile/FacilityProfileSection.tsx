
import type {
  BackendAssessmentSection,
  MentorAssignedFacility,
} from "../../data/assessment-backend.types";

import AssessmentSectionRenderer from "../../components/AssessmentSectionRenderer";
import "./facility-profile.scss";

interface FacilityProfileSectionProps {
  section: BackendAssessmentSection;
  answers: Record<string, unknown>;
  onAnswerChange: (questionId: string, answer: unknown) => void;
  facility?: MentorAssignedFacility;
  readOnly: boolean;
}

export default function FacilityProfileSection({
  section,
  answers,
  onAnswerChange,
  facility,
  readOnly,
}: FacilityProfileSectionProps) {
  return (
    <div className="facility-profile">
      <AssessmentSectionRenderer
        section={section}
        answers={answers}
        onAnswerChange={onAnswerChange}
        facility={facility}
        readOnly={readOnly}
      />
    </div>
  );
}
