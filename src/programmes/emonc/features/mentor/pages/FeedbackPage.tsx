import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import { Button } from '@carbon/react'

import FeedbackSummary from '../components/feedback/FeedbackSummary'
import FeedbackFilters from '../components/feedback/FeedbackFilters'
import FeedbackList from '../components/feedback/FeedbackList'
import FeedbackDetails from '../components/feedback/FeedbackDetails'
import MentorChallenges from '../components/feedback/MentorChallenges'

import { getMentorFeedback } from '../services/mentor-feedback.service'

import type {
  MentorFeedbackRecord,
  MentorFeedbackCategory,
  MentorFeedbackStatus,
} from '../types/mentor-feedback.types'

import '../styles/mentor-feedback.scss'

interface FeedbackPageProps {
  title: string
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Unable to load your feedback submissions. Please try again.'
}

function FeedbackPage({ title }: FeedbackPageProps) {
  const [feedback, setFeedback] = useState<MentorFeedbackRecord[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  const [searchTerm, setSearchTerm] = useState('')

  const [selectedStatus, setSelectedStatus] = useState<
    'All' | MentorFeedbackStatus
  >('All')

  const [selectedCategory, setSelectedCategory] = useState<
    'All' | MentorFeedbackCategory
  >('All')

  const [selectedFeedbackId, setSelectedFeedbackId] = useState<
    string | null
  >(null)

  useEffect(() => {
    let cancelled = false

    getMentorFeedback()
      .then((records) => {
        if (!cancelled) {
          setFeedback(records)
          setError(null)
        }
      })
      .catch((requestError: unknown) => {
        if (!cancelled) {
          setError(getErrorMessage(requestError))
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [retryCount])

  const filteredFeedback = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return feedback.filter((item) => {
      const matchesSearch =
        item.subject.toLowerCase().includes(normalizedSearch) ||
        item.description.toLowerCase().includes(normalizedSearch) ||
        (item.cohort?.name ?? '')
          .toLowerCase()
          .includes(normalizedSearch) ||
        (item.trainingModule?.title ?? '')
          .toLowerCase()
          .includes(normalizedSearch)

      const matchesStatus =
        selectedStatus === 'All' ||
        item.status === selectedStatus

      const matchesCategory =
        selectedCategory === 'All' ||
        item.category === selectedCategory

      return (
        matchesSearch &&
        matchesStatus &&
        matchesCategory
      )
    })
  }, [
    feedback,
    searchTerm,
    selectedStatus,
    selectedCategory,
  ])

  const selectedFeedback = feedback.find(
    (item) => item.id === selectedFeedbackId,
  )

  function handleRetry() {
    setLoading(true)
    setError(null)
    setFeedback([])
    setSelectedFeedbackId(null)
    setRetryCount((current) => current + 1)
  }

  function handleBack() {
    setSelectedFeedbackId(null)
  }

  return (
    <div className="mentor-feedback-page">
      <div className="mentor-feedback-page__header">
        <div>
          <p className="mentor-feedback-eyebrow">
            MENTOR WORKSPACE
          </p>

          <h1>{title}</h1>

          <p>
            View feedback submissions and responses from your
            County Mentor/RH.
          </p>
        </div>
      </div>

      <MentorChallenges />

      {loading ? (
        <div
          className="mentor-feedback-state"
          role="status"
          aria-live="polite"
        >
          <p>Loading your feedback submissions...</p>
        </div>
      ) : error ? (
        <section
          className="mentor-feedback-state mentor-feedback-state--error"
          role="alert"
        >
          <h3>Unable to load feedback</h3>

          <p>{error}</p>

          <Button kind="primary" onClick={handleRetry}>
            Try again
          </Button>
        </section>
      ) : selectedFeedback ? (
        <FeedbackDetails
          key={selectedFeedback.id}
          feedback={selectedFeedback}
          onBack={handleBack}
        />
      ) : (
        <>
          <FeedbackSummary feedback={feedback} />

          <section className="mentor-feedback-workspace">
            <div className="mentor-feedback-workspace__header">
              <div>
                <h2>My feedback submissions</h2>

                <p>
                  View feedback submitted by you and its review status.
                </p>
              </div>

              <span className="feedback-record-count">
                {filteredFeedback.length}{' '}
                {filteredFeedback.length === 1
                  ? 'record'
                  : 'records'}
              </span>
            </div>

            <FeedbackFilters
              searchTerm={searchTerm}
              selectedStatus={selectedStatus}
              selectedCategory={selectedCategory}
              onSearchChange={setSearchTerm}
              onStatusChange={setSelectedStatus}
              onCategoryChange={setSelectedCategory}
            />

            <FeedbackList
              feedback={filteredFeedback}
              hasRecords={feedback.length > 0}
              onView={(item) =>
                setSelectedFeedbackId(item.id)
              }
            />
          </section>
        </>
      )}
    </div>
  )
}

export default FeedbackPage