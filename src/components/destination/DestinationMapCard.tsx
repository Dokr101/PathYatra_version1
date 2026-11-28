import { Link } from 'react-router-dom'
import type { Destination } from '../../types'
import { hasLocation, LOCATION_NOT_SET } from '../../lib/format'
import { MapView } from '../MapViewLazy'

export interface DestinationMapCardProps {
  destination: Destination
}

/** The pinned location, or an explicit "no coordinates" card instead of a guess. */
export function DestinationMapCard({ destination }: DestinationMapCardProps) {
  if (!hasLocation(destination)) {
    return (
      <div className="rounded-2xl border border-line bg-paper-2/60 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">Map</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">
          {LOCATION_NOT_SET} — this place has no coordinates yet, so it is not pinned on the map and has no local
          forecast.
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white/55">
      <MapView
        destinations={[destination]}
        height="190px"
        zoom={destination.category === 'adventure' ? 9 : 10}
        fit
      />
      <div className="flex items-center justify-between px-3 py-2 text-[11px] text-ink-mute">
        <span>
          {destination.lat.toFixed(3)}°N, {destination.lng.toFixed(3)}°E
        </span>
        <Link to="/map" className="text-pine hover:underline">
          Nepal map
        </Link>
      </div>
    </div>
  )
}
