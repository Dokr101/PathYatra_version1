import { apiRequest } from './client'
import type { ApiItinerary } from './types'

/** CRUD for the signed-in traveller's itineraries (/api/itineraries). */
export function itinerariesApi() {
  return {
    list: (options: { signal?: AbortSignal } = {}) =>
      apiRequest<ApiItinerary[]>('/itineraries', { signal: options.signal }),
    create: (body: unknown, options: { signal?: AbortSignal } = {}) =>
      apiRequest<ApiItinerary>('/itineraries', { method: 'POST', body, signal: options.signal }),
    update: (id: string, body: unknown, options: { signal?: AbortSignal } = {}) =>
      apiRequest<ApiItinerary>(`/itineraries/${id}`, {
        method: 'PATCH',
        body,
        signal: options.signal,
      }),
    remove: (id: string, options: { signal?: AbortSignal } = {}) =>
      apiRequest<null>(`/itineraries/${id}`, { method: 'DELETE', signal: options.signal }),
  }
}
