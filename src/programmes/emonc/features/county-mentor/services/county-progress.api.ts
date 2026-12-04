import { backendRequest } from '../../../../../app/auth/services/authApi'

import type { CountyProgressResponse } from '../types/county-progress.types'

export const countyProgressApi = {
  async getCountyProgress(): Promise<CountyProgressResponse> {
    const response = await backendRequest<CountyProgressResponse>(
      '/emonc/progress/county',
    )

    return response.data
  },
}