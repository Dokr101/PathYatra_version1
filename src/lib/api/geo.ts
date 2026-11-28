import { apiRequest } from './client'
import type { ResolvedPlace } from './types'

/**
 * Reverse-geocode an approximated fix through the backend proxy. Never throws:
 * a name is a convenience, and a plan must stay usable when it is unavailable.
 */
export async function reverseGeocode(lat: number, lng: number): Promise<ResolvedPlace | null> {
  try {
    const data = await apiRequest<{ label: string | null; district: string | null }>(
      `/geo/reverse?lat=${lat}&lng=${lng}`,
    )
    if (!data.label) return null
    return { label: data.label, district: data.district ?? '' }
  } catch {
    return null
  }
}
