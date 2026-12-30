
import ConfirmDialog from "../../mentor/components/cohorts/ConfirmDialog";

import type {
  MentorAssignedFacility,
  BackendFacilityAssessment,
} from "../data/assessment-backend.types";

interface DeleteDraftAssessmentModalProps {
  assessment: BackendFacilityAssessment | null;
  facility?: MentorAssignedFacility;
  error: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

function formatDate(value?: string | null): string {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default function DeleteDraftAssessmentModal({
  assessment,
  facility,
  error,
  onClose,
  onConfirm,
}: DeleteDraftAssessmentModalProps) {
  if (!assessment) return null;

  return (
    <ConfirmDialog
      danger
      title="Delete unfinished assessment?"
      action="Delete assessment"
      onClose={onClose}
      onConfirm={onConfirm}
    >
      <p>
        The assessment of {facility?.name ?? "this facility"}, started on{" "}
        {formatDate(assessment.startedAt)}, will be deleted with all its
        answers, findings and recommendations. This cannot be undone.
      </p>
      {error && (
        <p className="facility-assessments__error" role="alert">
          {error}
        </p>
      )}
    </ConfirmDialog>
  );
}
