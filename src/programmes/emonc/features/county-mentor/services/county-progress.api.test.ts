import { beforeEach, describe, expect, it, vi } from 'vitest'

const backendRequest = vi.fn()

vi.mock('../../../../../app/auth/services/authApi', () => ({
  backendRequest: (...args: unknown[]) => backendRequest(...args),
}))

import { countyProgressApi } from './county-progress.api'

const progressResponse = {
  totalMentors: 1,
  totalMentees: 2,
  mentorSummaries: [
    {
      mentorId: 'mentor-1',
      mentorName: 'Test Mentor',
      totalCohorts: 1,
      totalMentees: 2,
      averageProgress: 65.5,
    },
  ],
  menteeProgress: [
    {
      progressId: 'progress-1',
      menteeId: 'mentee-1',
      menteeName: 'Test Mentee',
      mentorId: 'mentor-1',
      mentorName: 'Test Mentor',
      cohortId: 'cohort-1',
      assignmentId: 'assignment-1',
      progressPercentage: 65.5,
      status: 'IN_PROGRESS',
      startedAt: '2026-11-01T08:00:00.000Z',
      completedAt: null,
    },
  ],
}

describe('countyProgressApi', () => {
  beforeEach(() => {
    backendRequest.mockReset()
  })

  it('retrieves county progress using the authenticated backend endpoint', async () => {
    backendRequest.mockResolvedValue({
      data: progressResponse,
    })

    const result = await countyProgressApi.getCountyProgress()

    expect(backendRequest).toHaveBeenCalledTimes(1)
    expect(backendRequest).toHaveBeenCalledWith(
      '/emonc/progress/county',
    )
    expect(result).toEqual(progressResponse)
  })

  it('returns an empty progress response when no county progress exists', async () => {
    const emptyResponse = {
      totalMentors: 0,
      totalMentees: 0,
      mentorSummaries: [],
      menteeProgress: [],
    }

    backendRequest.mockResolvedValue({
      data: emptyResponse,
    })

    await expect(
      countyProgressApi.getCountyProgress(),
    ).resolves.toEqual(emptyResponse)
  })

  it('propagates backend errors without substituting mock data', async () => {
    const error = new Error('Forbidden')

    backendRequest.mockRejectedValue(error)

    await expect(
      countyProgressApi.getCountyProgress(),
    ).rejects.toBe(error)
  })
})