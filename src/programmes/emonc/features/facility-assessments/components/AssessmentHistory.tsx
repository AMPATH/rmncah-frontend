import { Button } from "@carbon/react";

import type {
  BackendFacility,
  BackendFacilityAssessment,
} from "../data/assessment-backend.types";

interface AssessmentHistoryProps {
  assessments: BackendFacilityAssessment[];
  facilities: BackendFacility[];
  loadingAssessment: boolean;
  historyError: string;
  canDeleteAssessment: (assessment: BackendFacilityAssessment) => boolean;
  onOpen: (assessment: BackendFacilityAssessment) => void;
  onDelete: (assessment: BackendFacilityAssessment) => void;
}

function formatDate(value?: string | null): string {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getFacilityCounty(facility?: BackendFacility): string {
  return facility?.subCounty?.county?.name ?? "County not recorded";
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "DRAFT":
      return "Draft";
    case "SUBMITTED":
      return "Submitted";
    case "COMPLETED":
      return "Completed";
    default:
      return status;
  }
}

export default function AssessmentHistory({
  assessments,
  facilities,
  loadingAssessment,
  historyError,
  canDeleteAssessment,
  onOpen,
  onDelete,
}: AssessmentHistoryProps) {
  return (
    <section className="facility-assessments__history">
      <div className="facility-assessments__history-heading">
        <div>
          <h2>Assessment history</h2>
          <p>Each facility visit is retained as a separate assessment.</p>
        </div>

        <span>{assessments.length} records</span>
      </div>

      {historyError && (
        <p className="facility-assessments__error" role="alert">
          {historyError}
        </p>
      )}

      {assessments.length === 0 ? (
        <div className="facility-assessments__empty">
          {historyError ? "No assessment records could be loaded." : "No facility assessments have been started."}
        </div>
      ) : (
        <div className="facility-assessments__table-wrap">
          <table>
            <thead>
              <tr>
                <th>Facility</th>
                <th>County</th>
                <th>Started</th>
                <th>Status</th>
                <th>Responses</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {assessments.map((assessment) => {
                const facility = facilities.find(
                  (entry) => entry.id === assessment.facilityId,
                );

                const isDraft = assessment.status === "DRAFT";
                const mayDelete = isDraft && canDeleteAssessment(assessment);

                return (
                  <tr key={assessment.id}>
                    <td>{facility?.name ?? "Facility no longer available"}</td>

                    <td>{getFacilityCounty(facility)}</td>

                    <td>{formatDate(assessment.startedAt)}</td>

                    <td>
                      <span
                        className={`facility-assessments__status facility-assessments__status--${assessment.status.toLowerCase()}`}
                      >
                        {getStatusLabel(assessment.status)}
                      </span>
                    </td>

                    <td>
                      {assessment.overallScore !== null
                        ? `${assessment.overallScore}%`
                        : "Not scored"}
                    </td>

                    <td>
                      <div className="facility-assessments__history-actions">
                        <Button
                          kind="ghost"
                          size="sm"
                          disabled={loadingAssessment}
                          onClick={() => onOpen(assessment)}
                        >
                          {isDraft ? "Continue" : "View"}
                        </Button>

                        {mayDelete && (
                          <Button
                            kind="danger--ghost"
                            size="sm"
                            disabled={loadingAssessment}
                            onClick={() => onDelete(assessment)}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
