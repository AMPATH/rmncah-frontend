
import { Modal } from "@carbon/react";

import type {
  MentorAssignedFacility,
  BackendFacilityAssessment,
} from "../data/assessment-backend.types";

interface DeleteDraftAssessmentModalProps {
  assessment: BackendFacilityAssessment | null;
  facility?: MentorAssignedFacility;
  deleting: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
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
  deleting,
  error,
  onClose,
  onConfirm,
}: DeleteDraftAssessmentModalProps) {
  return (
    <Modal
      open={Boolean(assessment)}
      modalHeading="Delete unfinished assessment?"
      primaryButtonText={deleting ? "Deleting..." : "Delete assessment"}
      secondaryButtonText="Cancel"
      primaryButtonDisabled={deleting}
      danger
      onRequestClose={() => {
        if (!deleting) onClose();
      }}
      onRequestSubmit={onConfirm}
    >
      <div className="facility-assessments__delete-confirmation">
        <p>
          You are about to permanently delete this unfinished facility
          assessment.
        </p>

        <dl>
          <div>
            <dt>Facility</dt>
            <dd>{facility?.name ?? "Facility assignment unavailable"}</dd>
          </div>

          <div>
            <dt>Assessment started</dt>
            <dd>{formatDate(assessment?.startedAt)}</dd>
          </div>

          <div>
            <dt>Status</dt>
            <dd>Draft</dd>
          </div>
        </dl>

        <p>
          All responses, findings and recommendations associated with this
          draft will also be permanently deleted. This action cannot be undone.
        </p>

        {error && (
          <p className="facility-assessments__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
