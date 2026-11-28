import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, BadgeCheck, Clock, HardDrive, MapPin, MessageSquarePlus, Star, ThumbsUp } from 'lucide-react'
import type { Review } from '../types'
import { useApp } from '../context/AppContext'
import { usePublicDestinations } from '../lib/publicDestinations'
import { GUIDES, SEED_REVIEWS } from '../data/content'
import { useDestinationReviews } from '../lib/publicReviews'
import { cx, formatDate, npr, initials, todayISO } from '../lib/format'
import { Modal, Pill, Rating, SectionHeading } from '../components/ui'

const SEED_REVIEW_IDS = new Set(SEED_REVIEWS.map((review) => review.id))

const CATEGORIES: Array<Review['category'] | 'All'> = [
  'All',
  'Destination',
  'Road & transport',
  'Hotels & stays',
  'Restaurants & food',
  'Activities',
  'Local hospitality',
  'Affordability',
]

export function Reviews() {
  const {
    reviews,
    user,
    submitReview,
    voteHelpful,
    votedReviews,
    reviewSyncError,
    retryReviewsSync,
  } = useApp()
  const [params] = useSearchParams()
  const { destinations } = usePublicDestinations()
  const getDestinationBySlug = (slug: string) => destinations.find((item) => item.slug === slug)
  const destinationFilter = params.get('destination')
  // The API pages reviews; 50 is its maximum page size, and this list is
  // filtered and sorted client-side.
  const { reviews: serverReviews, error: serverReviewsError, retry: retryServerReviews } =
    useDestinationReviews(destinationFilter ?? undefined, { pageSize: 50 })
  const allReviews = useMemo(() => {
    const serverIds = new Set(serverReviews.map((entry) => entry.id))
    // The approved server copy replaces the local pending copy of the same review.
    const localOnly = reviews.filter(
      (entry) => !serverIds.has(entry.id) && !(entry.serverId && serverIds.has(entry.serverId)),
    )
    return [...localOnly, ...serverReviews]
  }, [reviews, serverReviews])
  const [category, setCategory] = useState<Review['category'] | 'All'>('All')
  const [sort, setSort] = useState<'recent' | 'helpful' | 'highest'>('recent')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(5)
  const [subject, setSubject] = useState(destinationFilter ? getDestinationBySlug(destinationFilter)?.name ?? '' : '')
  const [reviewCategory, setReviewCategory] = useState<Review['category']>('Destination')
  const [text, setText] = useState('')
  const [spend, setSpend] = useState('')
  const [reviewDestination, setReviewDestination] = useState(destinationFilter ?? '')
  const [travelDate, setTravelDate] = useState(todayISO())

  const filtered = useMemo(() => {
    let list = [...allReviews]
    if (destinationFilter) list = list.filter((review) => review.destinationSlug === destinationFilter)
    if (category !== 'All') list = list.filter((review) => review.category === category)
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter(
        (review) =>
          review.text.toLowerCase().includes(q) ||
          review.subject.toLowerCase().includes(q) ||
          review.author.toLowerCase().includes(q),
      )
    }
    if (sort === 'helpful') list.sort((a, b) => b.helpful - a.helpful)
    if (sort === 'highest') list.sort((a, b) => b.rating - a.rating)
    if (sort === 'recent') list.sort((a, b) => b.date.localeCompare(a.date))
    return list
  }, [allReviews, category, destinationFilter, query, sort])

  // Every summary number must describe the same array as the list: a count from
  // all reviews with a bar width from a smaller set can disagree and exceed 100%.
  const summaryReviews = useMemo(
    () =>
      destinationFilter
        ? allReviews.filter((review) => review.destinationSlug === destinationFilter)
        : allReviews,
    [allReviews, destinationFilter],
  )
  const average = summaryReviews.length
    ? summaryReviews.reduce((sum, review) => sum + review.rating, 0) / summaryReviews.length
    : 0
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: summaryReviews.filter((review) => review.rating === star).length,
  }))
  const filterDestination = destinationFilter ? getDestinationBySlug(destinationFilter) : undefined

  const openForm = () => setOpen(true)

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!text.trim() || !subject.trim()) return
    const destination = getDestinationBySlug(reviewDestination)
    if (!destination) return
    void submitReview({
      author: user?.name ?? 'Guest traveller',
      home: '',
      category: reviewCategory,
      subject: subject.trim(),
      destinationSlug: destination.slug,
      rating,
      date: travelDate || todayISO(),
      spend: spend ? Number(spend) : undefined,
      text: text.trim(),
    })
    setOpen(false)
    setText('')
    setSubject('')
    setSpend('')
  }

  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <Pill tone="outline">
            <Star size={12} /> Community reviews
          </Pill>
          <h1 className="mt-4 font-display text-[clamp(2rem,4.4vw,3.3rem)] leading-[1] tracking-tight">
            The country, reviewed honestly.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Destinations, roads, stays, food, activities, hospitality and affordability. We do not invent verified
            badges — everything here is labelled as a community contribution until verification exists.
          </p>
        </div>
        <button type="button" onClick={openForm} className="btn-primary">
          <MessageSquarePlus size={15} /> Write a review
        </button>
      </div>

      {reviewSyncError ? (
        <div
          role="status"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-marigold/40 bg-marigold/10 px-4 py-3"
        >
          <p className="text-xs text-ink-soft">
            <strong className="font-semibold text-ink">Saved on this device.</strong> {reviewSyncError}
          </p>
          <button type="button" onClick={retryReviewsSync} className="btn-ghost shrink-0 py-2 text-xs">
            Retry sync
          </button>
        </div>
      ) : null}

      {serverReviewsError && destinationFilter ? (
        <div
          role="status"
          className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper-2/60 px-4 py-3"
        >
          <p className="text-xs text-ink-soft">
            Approved reviews could not be loaded. Showing this device’s copy.
          </p>
          <button type="button" onClick={retryServerReviews} className="btn-ghost shrink-0 py-2 text-xs">
            Try again
          </button>
        </div>
      ) : null}

      {filterDestination ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-paper-2/60 px-4 py-3">
          <p className="text-xs text-ink-soft">
            Showing reviews for <strong className="font-medium text-ink">{filterDestination.name}</strong>
          </p>
          <Link to="/reviews" className="text-[11px] font-medium text-pine">
            Clear filter
          </Link>
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.7fr]">
        {/* Summary */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-line bg-white/60 p-5">
            <div className="flex items-end gap-3">
              <p className="font-display text-5xl leading-none text-ink">{average.toFixed(1)}</p>
              <div className="pb-1">
                <Rating value={average} size={14} />
                <p className="mt-1 text-[11px] text-ink-mute">{summaryReviews.length} community reviews</p>
              </div>
            </div>
            <div className="mt-4 space-y-1.5">
              {distribution.map((row) => (
                <div key={row.star} className="flex items-center gap-2">
                  <span className="w-3 text-[11px] text-ink-mute">{row.star}</span>
                  <Star size={9} className="fill-marigold text-marigold" />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-2">
                    <div
                      className="h-full rounded-full bg-marigold"
                      style={{
                        width: `${summaryReviews.length ? (row.count / summaryReviews.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <span className="w-4 text-right text-[11px] text-ink-mute">{row.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white/55 p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">
              <BadgeCheck size={12} /> About verification
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-soft">
              A verified-visit label should mean something. Until PathYatra can confirm a booking or check-in, every
              entry stays a community review — useful, opinionated and unverified.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-paper-2/50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">Review categories</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CATEGORIES.filter((item) => item !== 'All').map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(category === item ? 'All' : item)}
                  className={cx(
                    'rounded-full border px-2.5 py-1 text-[11px] transition',
                    category === item ? 'border-pine bg-pine text-paper' : 'border-line text-ink-soft hover:border-pine-3',
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* List */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search reviews…"
              aria-label="Search reviews"
              className="field flex-1 py-2.5"
            />
            <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className="field max-w-[180px] py-2.5">
              <option value="recent">Most recent</option>
              <option value="helpful">Most helpful</option>
              <option value="highest">Highest rated</option>
            </select>
            {category !== 'All' ? (
              <button type="button" onClick={() => setCategory('All')} className="text-[11px] text-clay">
                Clear
              </button>
            ) : null}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-mute">
            Rows marked <strong className="font-medium text-ink-soft">Sample</strong> are bundled illustrations of
            the review format, not community submissions.
          </p>

          <div className="mt-3 space-y-2.5">
            {filtered.map((review) => {
              const destination = getDestinationBySlug(review.destinationSlug)
              const voted = votedReviews.includes(review.id)
              return (
                <article key={review.id} className="rounded-2xl border border-line bg-white/55 p-4">
                  <div className="flex items-start gap-3">
                    {/* Decorative: the author's name follows on the next line. */}
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pine/10 text-[11px] font-semibold text-pine"
                    >
                      {initials(review.author)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-ink">{review.author}</p>
                          <p className="text-[11px] text-ink-mute">
                            {[review.home, formatDate(review.date)].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <Rating value={review.rating} size={11} />
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <Pill tone="outline">{review.category}</Pill>
                        <span className="text-[11px] text-ink-mute">{review.subject}</span>
                        {destination ? (
                          <Link to={`/explore/${destination.slug}`} className="text-[11px] font-medium text-pine">
                            · {destination.district}
                          </Link>
                        ) : null}
                        {SEED_REVIEW_IDS.has(review.id) ? (
                          <span className="rounded-full border border-line bg-paper-2 px-2 py-0.5 text-[11px] uppercase tracking-wide text-ink-mute">
                            Sample
                          </span>
                        ) : (
                          <span className="rounded-full bg-paper-2 px-2 py-0.5 text-[11px] uppercase tracking-wide text-ink-mute">
                            Community
                          </span>
                        )}
                        {review.status === 'pending' && review.syncState === 'synced' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-marigold/40 bg-marigold/15 px-2 py-0.5 text-[11px] font-medium text-[#7a5410]">
                            <Clock size={9} /> Pending moderation
                          </span>
                        ) : null}
                        {review.syncState && review.syncState !== 'synced' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-paper-2 px-2 py-0.5 text-[11px] font-medium text-ink-mute">
                            <HardDrive size={9} /> Saved on this device
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-ink-soft">{review.text}</p>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 text-[11px] text-ink-mute">
                          {review.spend ? <span>Spent about {npr(review.spend)}</span> : null}
                          {destination ? (
                            <Link to={`/explore/${destination.slug}`} className="inline-flex items-center gap-1 text-pine">
                              <MapPin size={9} /> {destination.name.split('&')[0].trim()}
                            </Link>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => voteHelpful(review.id)}
                          aria-pressed={voted}
                          className={cx(
                            'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition',
                            voted ? 'border-pine bg-pine/10 text-pine' : 'border-line text-ink-mute hover:border-pine-3',
                          )}
                        >
                          <ThumbsUp size={10} /> Helpful · {review.helpful + (voted ? 1 : 0)}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-paper-3 px-5 py-12 text-center">
                <p className="font-display text-xl">No reviews match that.</p>
                <button type="button" onClick={() => { setQuery(''); setCategory('All') }} className="btn-ghost mt-4">
                  Reset filters
                </button>
              </div>
            ) : null}
          </div>

          <button type="button" onClick={openForm} className="btn-ghost mt-4 w-full">
            <MessageSquarePlus size={14} /> Share your experience
          </button>
        </div>
      </div>

      {/* Guides */}
      <section id="guides" className="mt-16 scroll-mt-24">
        <SectionHeading
          eyebrow="Local knowledge"
          title="Guides worth travelling with"
          description="A sample directory of specialists across the regions PathYatra covers. Verify licensing and insurance with the Nepal Tourism Board before you book."
          action={
            <Link to="/help" className="btn-ghost">
              How we vet guides <ArrowRight size={14} />
            </Link>
          }
        />
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {GUIDES.map((guide) => (
            <div key={guide.id} className="rounded-2xl border border-line bg-white/55 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-lg leading-tight text-ink">{guide.name}</p>
                  <p className="text-[11px] text-ink-mute">
                    {guide.base} · {guide.languages.join(', ')}
                  </p>
                </div>
                <span className="flex items-center gap-0.5 text-[11px] font-medium text-ink">
                  {guide.rating.toFixed(1)} <Star size={9} className="fill-marigold text-marigold" />
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {guide.specialities.map((speciality) => (
                  <span key={speciality} className="chip">
                    {speciality}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-[11px]">
                <span className="text-ink-mute">{guide.trips} journeys guided</span>
                <span className="font-medium text-ink">{npr(guide.dayRate)} / day</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Write a community review"
        description="Be specific, name what you paid, and say when you travelled. Reviews are published as unverified community contributions."
      >
        <form onSubmit={submit} className="space-y-3.5">
          <div>
            <span className="field-label">Your rating</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`${star} stars`}
                  aria-pressed={rating === star}
                  className="p-1"
                >
                  <Star size={22} className={star <= rating ? 'fill-marigold text-marigold' : 'text-paper-3'} />
                </button>
              ))}
              <span className="ml-2 text-xs text-ink-soft">{rating} / 5</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">Category</span>
              <select
                className="field"
                value={reviewCategory}
                onChange={(event) => setReviewCategory(event.target.value as Review['category'])}
              >
                {CATEGORIES.filter((item) => item !== 'All').map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="field-label">Travel date</span>
              <input type="date" className="field" value={travelDate} onChange={(event) => setTravelDate(event.target.value)} />
            </label>
          </div>

          <label className="block">
            <span className="field-label">Destination or place</span>
            <select className="field" value={reviewDestination} required onChange={(event) => {
              setReviewDestination(event.target.value)
              const match = getDestinationBySlug(event.target.value)
              if (match) setSubject(match.name)
            }}>
              <option value="">Choose a destination</option>
              {destinations.map((destination) => (
                <option key={destination.slug} value={destination.slug}>
                  {destination.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="field-label">Subject</span>
            <input className="field" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="What are you reviewing?" required />
          </label>

          <label className="block">
            <span className="field-label">Your experience</span>
            <textarea
              className="field min-h-[100px] resize-y"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="What surprised you? What would you tell the next traveller?"
              required
            />
          </label>

          <label className="block">
            <span className="field-label">Estimated spend (Rs., optional)</span>
            <input className="field" type="number" min={0} value={spend} onChange={(event) => setSpend(event.target.value)} placeholder="12000" />
          </label>

          <button
            type="submit"
            className="btn-primary w-full"
            disabled={!text.trim() || !subject.trim() || !reviewDestination}
          >
            <ThumbsUp size={14} /> {user ? 'Publish community review' : 'Save review on this device'}
          </button>
          <p className="text-[11px] leading-relaxed text-ink-mute">
            {user
              ? `Published under ${user.name}. Reviews are stored in your account and appear to everyone once a moderator approves them.`
              : 'You are signed out, so this review stays on this device and is labelled that way. Sign in to submit it for publication.'}{' '}
            The bundled sample reviews on this page are illustrative, not live community content. Do not include
            personal contact details.
          </p>
        </form>
      </Modal>
    </div>
  )
}
