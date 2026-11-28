import { Link } from 'react-router-dom'
import { ArrowRight, Clock, HardDrive } from 'lucide-react'
import type { Review } from '../../types'
import { formatDate } from '../../lib/format'
import { Rating } from '../ui'

export interface DestinationReviewsSectionProps {
  destinationSlug: string
  destinationName: string
  reviews: Review[]
  approvedCount: number
  averageRating: number | null
  error: string | null
  onRetry: () => void
}

/** Up to two reviews: the traveller's own pending ones first, then approved ones. */
export function DestinationReviewsSection({
  destinationSlug,
  destinationName,
  reviews,
  approvedCount,
  averageRating,
  error,
  onRetry,
}: DestinationReviewsSectionProps) {
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="font-display text-2xl text-ink">Community reviews</h2>
        <p className="flex items-center gap-2 text-[11px] text-ink-mute">
          {averageRating !== null ? (
            <span className="inline-flex items-center gap-1">
              <Rating value={averageRating} size={11} /> {averageRating.toFixed(1)}
            </span>
          ) : null}
          <span>
            {approvedCount} approved {approvedCount === 1 ? 'review' : 'reviews'}
          </span>
        </p>
      </div>
      {error ? (
        <div
          role="status"
          className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper-2/60 px-3 py-2"
        >
          <p className="text-[11px] text-ink-soft">Approved reviews could not be loaded just now.</p>
          <button type="button" onClick={onRetry} className="text-[11px] font-medium text-pine">
            Try again
          </button>
        </div>
      ) : null}
      {reviews.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">
          No community reviews yet.{' '}
          <Link to={`/reviews?destination=${destinationSlug}`} className="text-pine underline underline-offset-2">
            Be the first to write one
          </Link>
          .
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          {reviews.map((review) => (
            <div key={review.id} className="rounded-2xl border border-line bg-white/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink">{review.author}</p>
                <div className="flex items-center gap-1.5">
                  {review.status === 'pending' ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-marigold/40 bg-marigold/15 px-2 py-0.5 text-[11px] font-medium text-[#7a5410]">
                      <Clock size={9} /> Pending moderation
                    </span>
                  ) : null}
                  {review.syncState && review.syncState !== 'synced' ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-paper-2 px-2 py-0.5 text-[11px] font-medium text-ink-mute">
                      <HardDrive size={9} /> On this device
                    </span>
                  ) : null}
                  <Rating value={review.rating} size={11} />
                </div>
              </div>
              <p className="mt-1 text-[11px] text-ink-mute">
                {[review.home, formatDate(review.date), review.category].filter(Boolean).join(' · ')}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">{review.text}</p>
            </div>
          ))}
          <Link
            to={`/reviews?destination=${destinationSlug}`}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-pine"
          >
            All reviews for {destinationName.split('&')[0].trim()} <ArrowRight size={12} />
          </Link>
        </div>
      )}
    </section>
  )
}
