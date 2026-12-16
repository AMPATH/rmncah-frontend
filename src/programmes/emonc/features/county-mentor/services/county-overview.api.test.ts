import { beforeEach, describe, expect, it, vi } from 'vitest'

import { backendRequest } from '../../../../../app/auth/services/authApi'

import { countyOverviewApi } from './county-overview.api'

vi.mock('../../../../../app/auth/services/authApi', () => ({
  backendRequest: vi.fn(),
}))

const mockedBackendRequest = vi.mocked(backendRequest)

describe('countyOverviewApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads county challenges from the authenticated backend', async () => {
    const challenges = [
      {
        id: 'challenge-1',
        title: 'Equipment availability',
        description: 'Equipment requires follow-up.',
        category: 'FACILITY',
        priority: 'HIGH',
        status: 'REPORTED',
        createdAt: '2026-12-15T08:00:00.000Z',
        updatedAt: '2026-12-15T08:00:00.000Z',
      },
    ]

    mockedBackendRequest.mockResolvedValueOnce({
      data: challenges,
    } as Awaited<ReturnType<typeof backendRequest>>)

    await expect(countyOverviewApi.getChallenges()).resolves.toEqual(
      challenges,
    )

    expect(mockedBackendRequest).toHaveBeenCalledOnce()
    expect(mockedBackendRequest).toHaveBeenCalledWith(
      '/emonc/challenges/county',
    )
  })

  it('loads county feedback from the authenticated backend', async () => {
    const feedback = [
      {
        id: 'feedback-1',
        category: 'MENTORSHIP',
        subject: 'Mentorship support',
        description: 'Additional mentorship support requested.',
        status: 'SUBMITTED',
        response: null,
        reviewedAt: null,
        createdAt: '2026-12-15T08:00:00.000Z',
        updatedAt: '2026-12-15T08:00:00.000Z',
      },
    ]

    mockedBackendRequest.mockResolvedValueOnce({
      data: feedback,
    } as Awaited<ReturnType<typeof backendRequest>>)

    await expect(countyOverviewApi.getFeedback()).resolves.toEqual(
      feedback,
    )

    expect(mockedBackendRequest).toHaveBeenCalledOnce()
    expect(mockedBackendRequest).toHaveBeenCalledWith(
      '/emonc/feedback/county',
    )
  })

  it('returns empty arrays when the backend has no county records', async () => {
    mockedBackendRequest
      .mockResolvedValueOnce({
        data: [],
      } as Awaited<ReturnType<typeof backendRequest>>)
      .mockResolvedValueOnce({
        data: [],
      } as Awaited<ReturnType<typeof backendRequest>>)

    await expect(countyOverviewApi.getChallenges()).resolves.toEqual([])
    await expect(countyOverviewApi.getFeedback()).resolves.toEqual([])
  })

  it('rejects invalid challenge responses', async () => {
    mockedBackendRequest.mockResolvedValueOnce({
      data: null,
    } as Awaited<ReturnType<typeof backendRequest>>)

    await expect(countyOverviewApi.getChallenges()).rejects.toThrow(
      'invalid response',
    )
  })

  it('propagates backend errors', async () => {
    const error = new Error('Request failed')

    mockedBackendRequest.mockRejectedValueOnce(error)

    await expect(countyOverviewApi.getFeedback()).rejects.toThrow(error)
  })
})
