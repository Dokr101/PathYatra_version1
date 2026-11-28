import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronRight, Heart, Layers, MapPin } from 'lucide-react'
import type { Destination } from '../../types'
import { cx } from '../../lib/format'
import { DestinationImage } from '../DestinationImage'
import { Pill } from '../ui'

export interface DestinationHeroProps {
  destination: Destination
  category: { short: string; label: string }
  inSeason: boolean
  saved: boolean
  comparing: boolean
  onToggleWishlist: () => void
  onToggleCompare: () => void
  signedIn: boolean
}

/** Breadcrumb plus the photographic header with the save and compare actions. */
export function DestinationHero({
  destination,
  category,
  inSeason,
  saved,
  comparing,
  onToggleWishlist,
  onToggleCompare,
  signedIn,
}: DestinationHeroProps) {
  return (
    <>
      <div className="container-page pt-5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-mute">
          <Link to="/explore" className="inline-flex items-center gap-1 hover:text-pine">
            <ArrowLeft size={12} /> Explore Nepal
          </Link>
          <ChevronRight size={11} />
          <Link to={`/explore?category=${destination.category}`} className="hover:text-pine">
            {category.short}
          </Link>
          <ChevronRight size={11} />
          <span className="text-ink-soft">{destination.name}</span>
        </div>
      </div>

      <section className="container-page mt-3">
        <div className="relative overflow-hidden rounded-[26px] border border-line">
          <DestinationImage destination={destination} eager sizes="100vw" className="h-[380px] w-full sm:h-[460px]" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/35 to-ink/5" />

          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            <Pill tone="pine">{category.short}</Pill>
            {destination.hiddenGem ? <Pill tone="marigold">Hidden gem</Pill> : null}
            {inSeason ? <Pill tone="marigold">In season now</Pill> : null}
          </div>

          <div className="absolute right-4 top-4 flex gap-2">
            <button
              type="button"
              onClick={onToggleWishlist}
              aria-pressed={saved}
              className={cx(
                'flex items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-medium backdrop-blur-sm transition',
                saved ? 'border-saffron bg-saffron text-white' : 'border-paper/40 bg-ink/25 text-paper hover:bg-ink/40',
              )}
            >
              <Heart size={13} className={saved ? 'fill-current' : ''} /> {saved ? 'Saved' : 'Save'}
            </button>
            <button
              type="button"
              onClick={onToggleCompare}
              aria-pressed={comparing}
              className={cx(
                'flex items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-medium backdrop-blur-sm transition',
                comparing ? 'border-paper bg-paper text-pine' : 'border-paper/40 bg-ink/25 text-paper hover:bg-ink/40',
              )}
            >
              <Layers size={13} /> {comparing ? 'Comparing' : 'Compare'}
            </button>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-5 text-paper sm:p-8">
            <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-paper/70">
              <MapPin size={11} /> {destination.district} · {destination.province} Province
            </p>
            <h1 className="mt-2 max-w-3xl font-display text-[clamp(2rem,4.6vw,3.5rem)] leading-[0.98] tracking-tight text-paper">
              {destination.name}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-paper/80">{destination.tagline}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Link to={`/plan?destination=${destination.slug}`} className="btn-saffron">
                Begin Your Yatra <ArrowRight size={15} />
              </Link>
              <span className="text-[11px] text-paper/60">
                {signedIn
                  ? 'Saved to your account · available on every device you sign in to'
                  : 'Free to explore · sign in to save the plan'}
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
