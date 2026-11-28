import { describe, expect, it } from 'vitest'
import {
  approximateCoordinate,
  nearestOriginLabel,
  resolveOrigin,
} from '../geolocation'

describe('live-location naming', () => {
  it('falls back to the nearest known city when reverse geocoding is unavailable', () => {
    expect(nearestOriginLabel(27.7172, 85.324)).toEqual({
      label: 'Near Kathmandu',
      district: 'Kathmandu',
    })
    expect(nearestOriginLabel(28.2096, 83.9856).label).toBe('Near Pokhara')
  })

  it('rebuilds a saved GPS origin from its coordinates instead of the city list', () => {
    const origin = resolveOrigin('my-location', 'Baneshwor, Kathmandu', 27.717, 85.324)
    expect(origin).toMatchObject({ id: 'my-location', name: 'Baneshwor, Kathmandu', lat: 27.717, lng: 85.324 })
    // A stored draft has no district, so it must never silently become Kathmandu.
    expect(resolveOrigin('my-location')).toBeUndefined()
  })

  it('rounds persisted coordinates to about 110 m', () => {
    expect(approximateCoordinate(27.717249)).toBe(27.717)
  })
})
