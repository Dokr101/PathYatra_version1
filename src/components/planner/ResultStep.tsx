import { Compass } from 'lucide-react'
import type { Destination, RouteOption } from '../../types'
import type { User } from '../../context/AuthContext'
import { buildCostBreakdown, VERDICT_COPY } from '../../lib/pricing'
import {
  formatDate,
  hasLocation,
  LOCATION_NOT_SET,
  NOT_PRICED,
  npr,
} from '../../lib/format'
import { DestinationImage } from '../DestinationImage'
import { Pill } from '../ui'

type CostEstimate = ReturnType<typeof buildCostBreakdown>
type Verdict = (typeof VERDICT_COPY)[CostEstimate['verdict']]

export interface ResultStepProps {
  destination: Destination
  estimate: CostEstimate
  verdict: Verdict
  selectedRoute: RouteOption
  days: number
  startDate: string
  travelers: number
  interestCount: number
  user: User | null
  onSignInToSave: () => void
}

/**
 * The result rail: the planning estimate, its line-by-line cost breakdown and
 * the shape of the trip, kept visible throughout the wizard.
 */
export function ResultStep({
  destination,
  estimate,
  verdict,
  selectedRoute,
  days,
  startDate,
  travelers,
  interestCount,
  user,
  onSignInToSave,
}: ResultStepProps) {
  return (
    <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
      <div className="overflow-hidden rounded-2xl border border-line bg-white/60">
        <div className="relative">
          <DestinationImage destination={destination} className="h-32 w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/80 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-3 text-paper">
            <p className="text-[11px] uppercase tracking-[0.08em] text-paper/60">
              {destination.district} · {destination.difficulty}
            </p>
            <p className="font-display text-lg leading-tight">{destination.name}</p>
          </div>
        </div>
        <div className="p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-ink-mute">Planning estimate</span>
            <Pill tone={estimate.verdict === 'over' ? 'clay' : estimate.verdict === 'comfortable' ? 'pine' : 'marigold'}>
              {verdict.label}
            </Pill>
          </div>
          <p className="mt-2 font-display text-3xl leading-none text-ink">{npr(estimate.group)}</p>
          <p className="mt-1 text-[11px] text-ink-soft">
            {npr(estimate.perPerson)} per person · {travelers} {travelers === 1 ? 'traveller' : 'travellers'}
          </p>
          {destination.costPerDay === undefined || !hasLocation(destination) ? (
            <p className="mt-2 rounded-lg bg-marigold/15 px-2 py-1.5 text-[11px] leading-snug text-[#7a5410]">
              {[
                destination.costPerDay === undefined
                  ? `${NOT_PRICED}: daily costs use the national baseline.`
                  : null,
                hasLocation(destination) ? null : `${LOCATION_NOT_SET}: distance and transport are placeholders.`,
              ]
                .filter(Boolean)
                .join(' ')}
            </p>
          ) : null}

          <div className="mt-3 space-y-1.5">
            {estimate.lines.map((line) => (
              <div key={line.key} className="flex items-center justify-between text-[11px]">
                <span className="text-ink-mute">{line.label}</span>
                <span className="text-ink-soft">{npr(line.group)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-line pt-1.5 text-[11px]">
              <span className="text-ink-mute">Contingency</span>
              <span className="text-ink-soft">{npr(estimate.contingency * travelers)}</span>
            </div>
          </div>

          <div className="mt-3 rounded-xl bg-paper-2/60 px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
            {verdict.note}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <Pill tone="outline">{days} days</Pill>
            <Pill tone="outline">{formatDate(startDate)}</Pill>
            <Pill tone="outline">{selectedRoute.label}</Pill>
            <Pill tone="outline">{interestCount} interests</Pill>
          </div>

          {!user ? (
            <div className="mt-3 rounded-xl border border-line bg-white/60 px-3 py-2.5">
              <p className="text-[11px] leading-relaxed text-ink-mute">
                Generate and explore the plan without an account. It stays on this device until you sign in.
              </p>
              <button
                type="button"
                onClick={onSignInToSave}
                className="mt-1.5 text-[11px] font-medium text-pine underline underline-offset-2 hover:text-clay"
              >
                Sign in to save this trip to your account
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-paper-2/50 p-4">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">
          <Compass size={12} /> What happens next
        </p>
        <ol className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-ink-soft">
          <li>1. Day-by-day plan with travel, activities and meals.</li>
          <li>2. Editable days, add or remove stops, regenerate a day.</li>
          <li>3. Cost breakdown, packing list and travel notes.</li>
          <li>4. Print-ready PDF or a read-only share link.</li>
        </ol>
      </div>
    </aside>
  )
}
