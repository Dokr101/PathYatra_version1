import { Check } from 'lucide-react'
import type { Accommodation, Pace, Transport, TravelStyle } from '../../types'
import {
  ACCOMMODATION_LABELS,
  INTERESTS,
  PACE_LABELS,
  STYLE_LABELS,
  TRANSPORT_LABELS,
} from '../../data/taxonomy'
import { cx } from '../../lib/format'
import { ChoiceGrid, Notice } from '../ui'

export interface PreferencesStepProps {
  style: TravelStyle
  onStyleChange: (style: TravelStyle) => void
  pace: Pace
  onPaceChange: (pace: Pace) => void
  transport: Transport
  onTransportChange: (transport: Transport) => void
  accommodation: Accommodation
  onAccommodationChange: (accommodation: Accommodation) => void
}

/** Step 2: travel style, pace, transportation and accommodation. */
export function PreferencesStep({
  style,
  onStyleChange,
  pace,
  onPaceChange,
  transport,
  onTransportChange,
  accommodation,
  onAccommodationChange,
}: PreferencesStepProps) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl text-ink">How you like to travel</h2>
        <p className="mt-1 text-xs text-ink-soft">These choices change the pace, the route and the cost model.</p>
      </div>

      <div>
        <span className="field-label">Travel style</span>
        <ChoiceGrid
          columns={2}
          value={style}
          onChange={onStyleChange}
          options={(Object.keys(STYLE_LABELS) as TravelStyle[]).map((value) => ({
            value,
            label: STYLE_LABELS[value],
          }))}
        />
      </div>

      <div>
        <span className="field-label">Preferred pace</span>
        <ChoiceGrid
          columns={3}
          value={pace}
          onChange={onPaceChange}
          options={(Object.keys(PACE_LABELS) as Pace[]).map((value) => ({
            value,
            label: PACE_LABELS[value].split('—')[0].trim(),
            hint: PACE_LABELS[value].split('—')[1]?.trim(),
          }))}
        />
      </div>

      <div>
        <span className="field-label">Transportation</span>
        <ChoiceGrid
          columns={4}
          value={transport}
          onChange={onTransportChange}
          options={(Object.keys(TRANSPORT_LABELS) as Transport[]).map((value) => ({
            value,
            label: TRANSPORT_LABELS[value],
          }))}
        />
      </div>

      <div>
        <span className="field-label">Accommodation</span>
        <ChoiceGrid
          columns={3}
          value={accommodation}
          onChange={onAccommodationChange}
          options={(Object.keys(ACCOMMODATION_LABELS) as Accommodation[]).map((value) => ({
            value,
            label: ACCOMMODATION_LABELS[value].split('—')[0].trim(),
            hint: ACCOMMODATION_LABELS[value].split('—')[1]?.trim(),
          }))}
        />
      </div>
    </div>
  )
}

export interface InterestsStepProps {
  interests: string[]
  onToggleInterest: (id: string) => void
}

/** Step 3: the experiences that nudge which activities appear in the plan. */
export function InterestsStep({ interests, onToggleInterest }: InterestsStepProps) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-xl text-ink">What would you like to experience?</h2>
        <p className="mt-1 text-xs text-ink-soft">Pick as many as you like. They shape the activities in your days.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {INTERESTS.map((interest) => {
          const active = interests.includes(interest.id)
          return (
            <button
              key={interest.id}
              type="button"
              onClick={() => onToggleInterest(interest.id)}
              aria-pressed={active}
              className={cx(
                'flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs transition',
                active ? 'border-pine bg-pine text-paper' : 'border-line bg-white/60 text-ink hover:border-pine-3',
              )}
            >
              {interest.label}
              <span
                className={cx(
                  'flex h-4 w-4 items-center justify-center rounded-full border',
                  active ? 'border-paper bg-paper text-pine' : 'border-line',
                )}
              >
                {active ? <Check size={10} strokeWidth={3} /> : null}
              </span>
            </button>
          )
        })}
      </div>
      <Notice>
        Interests nudge which activities appear. Local food, viewpoints and cultural walks are always in the mix unless
        you remove them.
      </Notice>
    </div>
  )
}
