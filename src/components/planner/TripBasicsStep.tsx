import { Crosshair, Loader2, Users, Wallet } from 'lucide-react'
import type { Destination } from '../../types'
import { CATEGORIES, ORIGINS } from '../../data/taxonomy'
import { MY_LOCATION_ID, coordinateLabel } from '../../lib/geolocation'
import { npr, stayLabel, todayISO, STAY_NOT_SET } from '../../lib/format'
import { Notice } from '../ui'
import type { PlannerLocation } from './types'

export interface TripBasicsStepProps {
  catalog: Destination[]
  destination: Destination
  destinationSlug: string
  onSelectDestination: (slug: string) => void
  originId: string
  onSelectOrigin: (originId: string) => void
  myLocation: PlannerLocation | null
  naming: boolean
  locating: boolean
  /** True once this session's fix succeeded; keeps the live announcement honest. */
  locationConfirmed: boolean
  geoErrorMessage: string | null
  onLocateMe: () => void
  startDate: string
  onStartDateChange: (value: string) => void
  days: number
  onDaysChange: (days: number) => void
  travelers: number
  onTravelersChange: (travelers: number) => void
  budget: number
  budgetEditing: boolean
  budgetDigits: string
  onBudgetFocus: () => void
  onBudgetChange: (digits: string) => void
  onBudgetBlur: () => void
  estimateGroup: number
}

/**
 * Step 1: destination, starting point (including the one-tap GPS fix), dates,
 * party size and the group budget.
 */
export function TripBasicsStep({
  catalog,
  destination,
  destinationSlug,
  onSelectDestination,
  originId,
  onSelectOrigin,
  myLocation,
  naming,
  locating,
  locationConfirmed,
  geoErrorMessage,
  onLocateMe,
  startDate,
  onStartDateChange,
  days,
  onDaysChange,
  travelers,
  onTravelersChange,
  budget,
  budgetEditing,
  budgetDigits,
  onBudgetFocus,
  onBudgetChange,
  onBudgetBlur,
  estimateGroup,
}: TripBasicsStepProps) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-xl text-ink">Where and when</h2>
        <p className="mt-1 text-xs text-ink-soft">Start with the shape of the trip. You can change everything later.</p>
      </div>

      <label className="block">
        <span className="field-label">Destination</span>
        <select className="field" value={destinationSlug} onChange={(event) => onSelectDestination(event.target.value)}>
          {CATEGORIES.map((category) => (
            <optgroup key={category.id} label={category.label}>
              {catalog
                .filter((item) => item.category === category.id)
                .map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="block">
          <label className="field-label" htmlFor="planner-origin">
            Starting point
          </label>
          <select
            id="planner-origin"
            className="field"
            value={originId}
            onChange={(event) => onSelectOrigin(event.target.value)}
          >
            {myLocation ? (
              <option value={MY_LOCATION_ID}>
                {myLocation.label}
                {naming ? ' (naming…)' : ''}
              </option>
            ) : null}
            {ORIGINS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <button
              type="button"
              onClick={onLocateMe}
              disabled={locating}
              aria-describedby="planner-origin-hint"
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] font-medium text-ink-soft transition hover:border-pine-3 hover:text-pine disabled:opacity-60"
            >
              {locating ? <Loader2 size={11} className="animate-spin" /> : <Crosshair size={11} />}
              {locating ? 'Locating…' : 'Use my location'}
            </button>
            <span id="planner-origin-hint" className="text-[11px] leading-snug text-ink-mute">
              {myLocation
                ? `${naming ? 'Naming your area…' : 'Live location'} · ${coordinateLabel(
                    myLocation.lat,
                    myLocation.lng,
                  )}${myLocation.accuracyMeters ? ` · ±${myLocation.accuracyMeters} m` : ''} · this plan only`
                : locating
                  ? 'Waiting for your browser’s permission.'
                  : 'Or pick a city from the list.'}
            </span>
            <span role="status" aria-live="polite" className="sr-only">
              {locating
                ? 'Finding your location'
                : naming
                  ? 'Naming your area'
                  : myLocation && locationConfirmed
                    ? `Location set: ${myLocation.label}`
                    : ''}
            </span>
          </div>
          {geoErrorMessage ? (
            <div className="mt-2">
              <Notice tone="warn">{geoErrorMessage}</Notice>
            </div>
          ) : null}
        </div>
        <label className="block">
          <span className="field-label">Start date</span>
          <input
            type="date"
            className="field"
            min={todayISO()}
            value={startDate}
            onChange={(event) => onStartDateChange(event.target.value)}
          />
        </label>
        <label className="block">
          <span className="field-label">Days on the road</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDaysChange(Math.max(1, days - 1))}
              className="h-9 w-9 shrink-0 rounded-full border border-line text-sm text-ink-soft transition hover:bg-paper-2"
              aria-label="Fewer days"
            >
              −
            </button>
            <input
              type="number"
              min={1}
              max={21}
              className="field text-center"
              value={days}
              onChange={(event) => onDaysChange(Number(event.target.value) || 1)}
            />
            <button
              type="button"
              onClick={() => onDaysChange(Math.min(21, days + 1))}
              className="h-9 w-9 shrink-0 rounded-full border border-line text-sm text-ink-soft transition hover:bg-paper-2"
              aria-label="More days"
            >
              +
            </button>
          </div>
          <span className="mt-1 block text-[11px] text-ink-mute">
            {destination.minDays === undefined || destination.maxDays === undefined
              ? STAY_NOT_SET
              : `Suggested ${stayLabel(destination.minDays, destination.maxDays)}`}
          </span>
        </label>
        <label className="block">
          <span className="field-label">Travellers</span>
          <div className="flex items-center gap-2">
            <Users size={15} className="text-ink-mute" />
            <input
              type="number"
              min={1}
              max={20}
              className="field"
              value={travelers}
              onChange={(event) => onTravelersChange(Number(event.target.value) || 1)}
            />
          </div>
        </label>
      </div>

      <label className="block">
        <span className="field-label">Total budget for the group (Rs.)</span>
        <div className="flex items-center gap-2">
          <Wallet size={16} className="text-ink-mute" />
          <input
            type="text"
            inputMode="numeric"
            className="field"
            value={budgetEditing ? budgetDigits : npr(budget)}
            onFocus={onBudgetFocus}
            onChange={(event) => onBudgetChange(event.target.value.replace(/[^0-9]/g, ''))}
            onBlur={onBudgetBlur}
          />
        </div>
        <span className="mt-1 block text-[11px] text-ink-mute">
          Everything except international flights. {npr(estimateGroup)} is our current estimate.
        </span>
      </label>

      {destination.minDays !== undefined &&
      destination.maxDays !== undefined &&
      (days < destination.minDays || days > destination.maxDays) ? (
        <Notice tone="warn">
          {days} days sits outside the usual {destination.minDays}–{destination.maxDays} day range for this place. The
          plan will still generate, but expect a compressed or stretched version of the route.
        </Notice>
      ) : null}
    </div>
  )
}
