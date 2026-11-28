/**
 * The PathYatra API client, split per namespace. Everything is re-exported here
 * so callers keep importing from `lib/api` without knowing the layout.
 */

export {
  ApiRequestError,
  apiErrorMessage,
  apiRequest,
  apiUpload,
  isAbortError,
  queryString,
  type AdminParams,
  type RequestOptions,
} from './client'

export type * from './types'

export { authApi } from './auth'
export { favoritesApi } from './favorites'
export { itinerariesApi } from './itineraries'
export { reviewsApi } from './reviews'
export { adminApi, type AdminClient } from './admin'
export { reverseGeocode } from './geo'
