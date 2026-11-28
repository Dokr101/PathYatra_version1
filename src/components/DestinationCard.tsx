import { Link } from 'react-router-dom'
import { ArrowUpRight, Heart, Layers, MapPin, Star } from 'lucide-react'
import type { Destination } from '../types'
import { CATEGORY_MAP } from '../data/taxonomy'
import { useDestinationBySlug } from '../lib/publicDestinations'
import { useApp } from '../context/AppContext'
import { costPerDayLabel, monthsLabel, cx, stayLabel, truncateText } from '../lib/format'
import { DestinationImage } from './DestinationImage'
import { Pill } from './ui'

/* The landing page keeps to ink + one accent, so difficulty is weighted rather
   than coloured: easiest is the accent, hardest is full ink. */
const DIFFICULTY_TONE: Record<string, string> = {
  Easy: 'text-accent',
  Moderate: 'text-ink-soft',
  Challenging: 'text-ink',
  Difficult: 'text-ink',
}

export function DestinationCard({
  destination,
  dense = false,
  variant = 'catalog',
  enterDelay,
}: {
  destination: Destination
  dense?: boolean
  /**
   * 'catalog' keeps the full 4-metric comparison layout (used on /explore).
   * 'editorial' shows a calmer photograph + title + summary showcase for Home.
   */
  variant?: 'catalog' | 'editorial'
  /** Milliseconds before the entrance plays; omit to skip the animation. */
  enterDelay?: number
}) {
  const { wishlist, toggleWishlist, compare, toggleCompare } = useApp()
  const saved = wishlist.includes(destination.slug)
  const comparing = compare.includes(destination.slug)
  const category = CATEGORY_MAP[destination.category]

  if (variant === 'editorial') {
    return (
      <article
        className={cx(
          'motion-card group relative flex flex-col overflow-hidden rounded-[22px] border border-line bg-[#fffdf7]/85 shadow-card hover:shadow-lift',
          enterDelay !== undefined && 'fade-up',
        )}
        style={enterDelay !== undefined ? { animationDelay: `${enterDelay}ms` } : undefined}
      >
        <Link to={`/explore/${destination.slug}`} className="flex flex-1 flex-col">
          <div className="editorial-photo-frame relative aspect-[4/3] overflow-hidden">
            <DestinationImage
              destination={destination}
              className="editorial-photo motion-image h-full w-full group-hover:scale-[1.025]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/25 via-transparent to-transparent" />
            <div className="absolute left-3.5 top-3.5">
              <span className="inline-flex items-center rounded-full border border-white/30 bg-paper/90 px-2.5 py-1 text-[11px] font-medium text-ink backdrop-blur-sm">
                {category.short}
              </span>
            </div>
          </div>

          <div className="flex flex-1 flex-col p-5">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-mute">
              {destination.district} · {destination.province}
            </p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-2xl leading-tight text-ink">{destination.name}</h3>
              <ArrowUpRight
                size={16}
                className="motion-icon shrink-0 text-ink-mute group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
              />
            </div>
            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">
              {truncateText(destination.summary)}
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => toggleWishlist(destination.slug)}
          aria-label={saved ? `Remove ${destination.name} from wishlist` : `Save ${destination.name} to wishlist`}
          aria-pressed={saved}
          className={cx(
            'motion-press absolute right-3.5 top-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-sm',
            saved
              ? 'border-accent bg-accent text-white'
              : 'border-white/45 bg-ink/25 text-white hover:bg-ink/45',
          )}
        >
          <Heart size={14} className={cx('motion-icon', saved ? 'fill-current' : '')} />
        </button>
      </article>
    )
  }

  return (
    <article
      className={cx(
        'motion-card group relative flex flex-col overflow-hidden rounded-[22px] border border-line bg-[#fffdf7]/80 shadow-card hover:shadow-lift',
        enterDelay !== undefined && 'fade-up',
      )}
      style={enterDelay !== undefined ? { animationDelay: `${enterDelay}ms` } : undefined}
    >
      <Link to={`/explore/${destination.slug}`} className="flex flex-1 flex-col">
        <div className={cx('relative overflow-hidden', dense ? 'aspect-[16/9]' : 'aspect-[3/2]')}>
          <DestinationImage
            destination={destination}
            className="motion-image h-full w-full group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/5 to-transparent" />

          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            <Pill tone="pine" className="backdrop-blur-sm text-white">
              {category.short}
            </Pill>
            {destination.hiddenGem ? <Pill tone="marigold">Hidden gem</Pill> : null}
          </div>

          <div className="absolute inset-x-3 bottom-3 text-paper">
            <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.08em] text-paper/75">
              <MapPin size={10} /> {destination.district} · {destination.province}
            </p>
            <h3 className="mt-1 font-display text-[1.35rem] leading-tight text-paper">{destination.name}</h3>
          </div>
        </div>

        <div className="flex flex-1 flex-col p-4">
          {typeof destination.reviewCount === 'number' && destination.reviewCount > 0 ? (
            <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-ink-mute">
              <Star size={9} className="fill-marigold text-marigold" />
              {destination.averageRating ? destination.averageRating.toFixed(1) : '—'}
              <span className="font-normal">
                · {destination.reviewCount} {destination.reviewCount === 1 ? 'review' : 'reviews'}
              </span>
            </p>
          ) : null}
          <p className="line-clamp-2 text-sm leading-relaxed text-ink-soft">{truncateText(destination.summary)}</p>

          <dl className="mt-4 grid grid-cols-2 gap-x-2 gap-y-2.5 border-t border-line pt-3">
            <div>
              <dt className="text-[11px] uppercase tracking-[0.08em] text-ink-mute">Best season</dt>
              <dd className="mt-0.5 text-[11px] font-medium text-ink">{monthsLabel(destination.bestMonths)}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.08em] text-ink-mute">Suggested</dt>
              <dd className="mt-0.5 text-[11px] font-medium text-ink">
                {stayLabel(destination.minDays, destination.maxDays)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.08em] text-ink-mute">From</dt>
              <dd className="mt-0.5 text-[11px] font-medium text-ink">
                {costPerDayLabel(destination.costPerDay)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.08em] text-ink-mute">Difficulty</dt>
              <dd className={cx('mt-0.5 text-[11px] font-medium', DIFFICULTY_TONE[destination.difficulty])}>
                {destination.difficulty}
              </dd>
            </div>
          </dl>

          <div className="mt-auto flex items-center justify-between pt-4">
            <span className="text-[11px] font-medium text-pine">View destination</span>
            <ArrowUpRight size={15} className="motion-icon text-pine group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </div>
      </Link>

      <div className="absolute right-3 top-3 z-10 flex gap-1.5">
        <button
          type="button"
          onClick={() => toggleWishlist(destination.slug)}
          aria-label={saved ? `Remove ${destination.name} from wishlist` : `Save ${destination.name} to wishlist`}
          aria-pressed={saved}
          className={cx(
            'motion-press flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-sm',
            saved
              ? 'border-saffron bg-saffron text-white'
              : 'border-paper/40 bg-ink/25 text-paper hover:bg-ink/40',
          )}
        >
          <Heart size={14} className={cx('motion-icon', saved ? 'fill-current' : '')} />
        </button>
        <button
          type="button"
          onClick={() => toggleCompare(destination.slug)}
          aria-label={comparing ? `Remove ${destination.name} from comparison` : `Compare ${destination.name}`}
          aria-pressed={comparing}
          className={cx(
            'motion-press flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-sm',
            comparing
              ? 'border-paper bg-paper text-pine'
              : 'border-paper/40 bg-ink/25 text-paper hover:bg-ink/40',
          )}
        >
          <Layers size={14} className="motion-icon" />
        </button>
      </div>
    </article>
  )
}

export function MiniDestination({ slug }: { slug: string }) {
  const destination = useDestinationBySlug(slug)
  if (!destination) return null
  return (
    <Link
      to={`/explore/${destination.slug}`}
      className="group flex items-center gap-3 rounded-2xl border border-line bg-white/50 p-2.5 transition hover:border-pine-3"
    >
      <span className="h-12 w-16 shrink-0 overflow-hidden rounded-lg">
        <DestinationImage destination={destination} className="h-full w-full" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium text-ink">{destination.name}</span>
        <span className="block truncate text-[11px] text-ink-mute">
          {destination.district} · {monthsLabel(destination.bestMonths)}
        </span>
      </span>
      <ArrowUpRight size={13} className="shrink-0 text-ink-mute transition group-hover:text-pine" />
    </Link>
  )
}
