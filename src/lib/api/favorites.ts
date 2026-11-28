import { apiRequest } from './client'
import type { ApiFavorite } from './types'

/** The signed-in traveller's wishlist (/api/favorites). */
export function favoritesApi() {
  return {
    list: (options: { signal?: AbortSignal } = {}) =>
      apiRequest<ApiFavorite[]>('/favorites', { signal: options.signal }),
    add: (destinationId: string, options: { signal?: AbortSignal } = {}) =>
      apiRequest<ApiFavorite>(`/favorites/${destinationId}`, {
        method: 'POST',
        signal: options.signal,
      }),
    remove: (destinationId: string, options: { signal?: AbortSignal } = {}) =>
      apiRequest<null>(`/favorites/${destinationId}`, {
        method: 'DELETE',
        signal: options.signal,
      }),
  }
}
