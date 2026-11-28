import { Check, MapPin, Route } from 'lucide-react'
import type { Destination, Origin, RouteOption, RouteType } from '../../types'
import { MY_LOCATION_ID } from '../../lib/geolocation'
import { cx, npr } from '../../lib/format'
import { hoursLabel } from '../../lib/route'
import { Notice } from '../ui'

export interface RoutePickerStepProps {
  routes: RouteOption[]
  routeType: RouteType
  onRouteTypeChange: (type: RouteType) => void
  origin: Origin
  destination: Destination
  travelers: number
  error: string | null
}

/** Step 4: the three modelled routes, with distance, road time and trade-off. */
export function RoutePickerStep({
  routes,
  routeType,
  onRouteTypeChange,
  origin,
  destination,
  travelers,
  error,
}: RoutePickerStepProps) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-xl text-ink">Choose your route</h2>
        <p className="mt-1 text-xs text-ink-soft">
          {origin.name} → {destination.name.split('&')[0].trim()} · {travelers}{' '}
          {travelers === 1 ? 'traveller' : 'travellers'}
        </p>
      </div>
      <div className="space-y-2.5">
        {routes.map((option) => {
          const active = option.type === routeType
          return (
            <button
              key={option.type}
              type="button"
              onClick={() => onRouteTypeChange(option.type)}
              className={cx(
                'w-full rounded-2xl border p-4 text-left transition',
                active ? 'border-pine bg-pine/5' : 'border-line bg-white/50 hover:border-pine-3',
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    {option.label}
                    {active ? <Check size={14} className="text-pine" /> : null}
                  </p>
                  <p className="text-[11px] text-ink-mute">{option.headline}</p>
                </div>
                <p className="text-sm font-medium text-pine">{npr(option.costPerPerson * 2)}</p>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-soft">
                <span className="inline-flex items-center gap-1">
                  <Route size={11} /> {option.distanceKm} km
                </span>
                <span>{hoursLabel(option.hours)} each way</span>
                <span>{option.mode}</span>
              </div>
              {option.stops.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {option.stops.slice(0, 3).map((stop) => (
                    <span key={stop.name} className="chip">
                      <MapPin size={9} /> {stop.name}
                    </span>
                  ))}
                </div>
              ) : null}
              <p className="mt-2 text-[11px] leading-relaxed text-ink-mute">{option.tradeoff}</p>
            </button>
          )
        })}
      </div>
      {origin.id === MY_LOCATION_ID ? (
        <Notice>
          Routing from your GPS point uses the road model only. Flights are offered from Kathmandu, Pokhara and Lumbini,
          so the fastest option here is overland.
        </Notice>
      ) : null}
      <Notice tone="warn">
        Distances and drive times are modelled from coordinates and road class, not live traffic. Roads in Nepal change
        with weather. Check conditions before departure.
      </Notice>
      {error ? (
        <p className="rounded-xl border border-clay/30 bg-clay/10 px-3 py-2 text-xs text-clay">{error}</p>
      ) : null}
    </div>
  )
}
