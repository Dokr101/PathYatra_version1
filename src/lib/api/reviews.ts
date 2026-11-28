import { apiRequest, queryString } from './client'
import type { ApiReview } from './types'

/** Community reviews: public reads per destination, authenticated writes. */
export function reviewsApi() {
  return {
    forDestination: (
      slug: string,
      options: { page?: number; pageSize?: number; signal?: AbortSignal } = {},
    ) =>
      apiRequest<{
        destination: { id: string; name: string; slug: string }
        reviewCount: number
        averageRating: number | null
        items: ApiReview[]
        page: number
        pageSize: number
        totalPages: number
      }>(
        `/destinations/${slug}/reviews${queryString({ page: options.page, pageSize: options.pageSize })}`,
        { signal: options.signal },
      ),
    create: (
      body: { destinationId: string; rating: number; comment?: string; travelDate?: string },
      options: { signal?: AbortSignal } = {},
    ) => apiRequest<ApiReview>('/reviews', { method: 'POST', body, signal: options.signal }),
  }
}
