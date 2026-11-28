import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react'
import { cx } from '../../lib/format'
import { DayCardSkeleton } from '../CardSkeletons'

export interface PlannerWizardProps {
  /** One label per step, in order; the last step generates instead of advancing. */
  stepLabels: string[]
  step: number
  onSelectStep: (step: number) => void
  generating: boolean
  days: number
  originName?: string
  onBack: () => void
  onContinue: () => void
  onGenerate: () => void
  /** The persistent summary rail beside the wizard. */
  aside: ReactNode
  /** The body of the current step. */
  children: ReactNode
}

/**
 * The wizard shell: progress stepper, step card, footer navigation and the
 * generating state. It owns nothing about the trip itself — every answer lives
 * in the planner page and reaches the steps as props.
 */
export function PlannerWizard({
  stepLabels,
  step,
  onSelectStep,
  generating,
  days,
  originName,
  onBack,
  onContinue,
  onGenerate,
  aside,
  children,
}: PlannerWizardProps) {
  const lastStep = stepLabels.length - 1

  return (
    <div className="mt-7 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div>
        {/* Stepper */}
        <div className="flex items-center gap-1.5">
          {stepLabels.map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => onSelectStep(index)}
              className="flex flex-1 flex-col gap-1.5 text-left"
              aria-current={step === index}
            >
              <span
                className={cx('h-1 w-full rounded-full transition', index <= step ? 'bg-pine' : 'bg-paper-3')}
              />
              <span
                className={cx(
                  'hidden text-[11px] font-medium uppercase tracking-[0.08em] sm:block',
                  index === step ? 'text-ink' : 'text-ink-mute',
                )}
              >
                {index + 1}. {label}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-white/55 p-5 sm:p-6">
          {generating ? (
            <div role="status" aria-live="polite">
              <p className="flex items-center gap-2 font-display text-xl text-ink">
                <Sparkles size={16} className="animate-pulse text-marigold" />
                Assembling {days === 1 ? 'your day' : `your ${days} days`}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                Weighing road time, altitude, season and your budget{originName ? ` from ${originName}` : ''}.
              </p>
              <div className="mt-4 space-y-3" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((item) => (
                  <DayCardSkeleton key={item} />
                ))}
              </div>
            </div>
          ) : (
            children
          )}

          {generating ? null : (
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
              <button
                type="button"
                onClick={onBack}
                disabled={step === 0}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft disabled:opacity-30"
              >
                <ArrowLeft size={14} /> Back
              </button>
              {step < lastStep ? (
                <button type="button" onClick={onContinue} className="btn-primary">
                  Continue <ArrowRight size={14} />
                </button>
              ) : (
                <button type="button" onClick={onGenerate} className="btn-saffron">
                  <Sparkles size={15} /> Generate itinerary
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {aside}
    </div>
  )
}
