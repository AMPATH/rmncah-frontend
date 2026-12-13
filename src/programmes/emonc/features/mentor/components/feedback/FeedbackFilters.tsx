import { Search } from '@carbon/react'

import type {
  MentorFeedbackCategory,
  MentorFeedbackStatus,
} from '../../types/mentor-feedback.types'

interface FeedbackFiltersProps {
  searchTerm: string
  selectedStatus: 'All' | MentorFeedbackStatus
  selectedCategory: 'All' | MentorFeedbackCategory

  onSearchChange: (value: string) => void
  onStatusChange: (
    value: 'All' | MentorFeedbackStatus,
  ) => void
  onCategoryChange: (
    value: 'All' | MentorFeedbackCategory,
  ) => void
}

function FeedbackFilters({
  searchTerm,
  selectedStatus,
  selectedCategory,
  onSearchChange,
  onStatusChange,
  onCategoryChange,
}: FeedbackFiltersProps) {
  return (
    <div className="mentor-feedback-filters">
      <div className="mentor-feedback-filters__search">
        <Search
          size="lg"
          labelText="Search feedback"
          placeholder="Search subject, description, cohort or module"
          value={searchTerm}
          onChange={(event) =>
            onSearchChange(event.target.value)
          }
        />
      </div>

      <div className="feedback-filter-field">
        <label htmlFor="feedback-category">
          Category
        </label>

        <select
          id="feedback-category"
          value={selectedCategory}
          onChange={(event) =>
            onCategoryChange(
              event.target.value as
                | 'All'
                | MentorFeedbackCategory,
            )
          }
        >
          <option value="All">All categories</option>
          <option value="TRAINING">Training</option>
          <option value="MENTORSHIP">Mentorship</option>
          <option value="LEARNING_MATERIALS">
            Learning materials
          </option>
          <option value="FACILITY">Facility</option>
          <option value="ORGANIZATION">Organization</option>
          <option value="GENERAL">General</option>
        </select>
      </div>

      <div className="feedback-filter-field">
        <label htmlFor="feedback-status">
          Status
        </label>

        <select
          id="feedback-status"
          value={selectedStatus}
          onChange={(event) =>
            onStatusChange(
              event.target.value as
                | 'All'
                | MentorFeedbackStatus,
            )
          }
        >
          <option value="All">All statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="UNDER_REVIEW">Under review</option>
          <option value="RESPONDED">Responded</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>
    </div>
  )
}

export default FeedbackFilters