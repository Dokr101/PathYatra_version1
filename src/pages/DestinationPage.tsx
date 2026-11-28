import { useEffect, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowRight,
  Backpack,
  CalendarDays,
  Clock,
  Compass,
  Mountain,
  ShieldCheck,
  Star,
  Ticket,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react'
import { CATEGORY_MAP } from '../data/taxonomy'
import { usePublicDestinations } from '../lib/publicDestinations'
import { useDestinationReviews } from '../lib/publicReviews'
import { ORIGINS, MONTHS } from '../data/taxonomy'
import { useApp } from '../context/AppContext'
import { buildCostBreakdown } from '../lib/pricing'
import { routeByType } from '../lib/route'
import {
  costPerDayLabel,
  cx,
  formatDate,
  monthIndex,
  monthsLabel,
  NOT_PRICED,
  npr,
  SEASON_NOT_SET,
  stayLabel,
} from '../lib/format'
import { trackRecent } from '../lib/recent'
import { ScenicArt } from '../components/ScenicArt'
import { WeatherPanel } from '../components/WeatherPanel'
import { DestinationCard } from '../components/DestinationCard'
import { Pill, SectionHeading } from '../components/ui'
import { DestinationHero } from '../components/destination/DestinationHero'
import { DestinationTabs } from '../components/destination/DestinationTabs'
import { DestinationMapCard } from '../components/destination/DestinationMapCard'
import { DestinationReviewsSection } from '../components/destination/DestinationReviewsSection'
import { DestinationTravelInfoSection } from '../components/destination/DestinationTravelInfoSection'
import { NotFound } from './NotFound'

export function DestinationPage() {
  const { slug } = useParams()
  const { destinations, loading: destinationsLoading } = usePublicDestinations()
  const destination = destinations.find((item) => item.slug === slug)
  const {
    wishlist,
    toggleWishlist,
    wishlistSyncError,
    retryWishlistSync,
    compare,
    toggleCompare,
    myReviews,
    prefs,
    user,
  } = useApp()
  const {
    reviews: serverReviews,
    reviewCount: serverReviewCount,
    averageRating: serverAverageRating,
    error: reviewsError,
    retry: retryReviews,
  } = useDestinationReviews(destination?.slug)

  useEffect(() => {
    if (destination) trackRecent(destination.slug)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [destination])

  const origin = ORIGINS.find((item) => item.id === prefs.startPoint) ?? ORIGINS[0]
  const month = new Date().getMonth() + 1

  const estimate = useMemo(() => {
    // No stated stay length or daily cost means there is no honest estimate; the
    // cost section says so instead of pricing a fabricated stay.
    if (!destination || destination.minDays === undefined || destination.costPerDay === undefined) {
      return null
    }
    const days = destination.minDays
    const travelers = 2
    const route = routeByType(destination, origin, travelers, 'mixed', 'budget')
    return {
      days,
      travelers,
      route,
      breakdown: buildCostBreakdown({
        destination,
        days,
        travelers,
        accommodation: 'mid',
        route,
        activitySpend: 0,
        budget: 0,
      }),
    }
  }, [destination, origin])

  if (!destination) {
    if (destinationsLoading) {
      return (
        <div className="container-page py-16" aria-busy="true">
          <div className="h-72 animate-pulse rounded-3xl bg-paper-2" />
          <div className="mt-6 h-4 w-1/2 animate-pulse rounded bg-paper-2" />
          <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-paper-2" />
        </div>
      )
    }
    return <NotFound />
  }

  const category = CATEGORY_MAP[destination.category]
  const saved = wishlist.includes(destination.slug)
  const comparing = compare.includes(destination.slug)
  const explicitRelated = destination.nearby
    .map((item) => destinations.find((entry) => entry.slug === item))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
  const related =
    explicitRelated.length >= 3
      ? explicitRelated.slice(0, 3)
      : [
          ...explicitRelated,
          ...destinations.filter(
            (item) =>
              item.category === destination.category &&
              item.slug !== destination.slug &&
              !explicitRelated.some((entry) => entry.slug === item.slug),
          ),
        ].slice(0, 3)
  const serverReviewIds = new Set(serverReviews.map((review) => review.id))
  // Once the server has the review, its (approved) copy wins over the local one.
  const ownReviews = myReviews.filter(
    (review) =>
      review.destinationSlug === destination.slug &&
      !serverReviewIds.has(review.id) &&
      !(review.serverId && serverReviewIds.has(review.serverId)),
  )
  const destinationReviews = [...ownReviews, ...serverReviews].slice(0, 2)
  const approvedReviews = destination.reviewCount ?? serverReviewCount
  const averageRating = destination.averageRating ?? serverAverageRating
  const travelMonth = monthIndex(formatDate(new Date().toISOString()))
  const seasonKnown = destination.bestMonths.length > 0
  const inSeason = seasonKnown && destination.bestMonths.includes(travelMonth)

  const sections = [
    { id: 'overview', label: 'Overview' },
    { id: 'highlights', label: 'Highlights' },
    { id: 'season', label: 'Best time' },
    { id: 'activities', label: 'Activities' },
    { id: 'food', label: 'Local food' },
    { id: 'essentials', label: 'Essentials' },
    ...(destination.travelInfo && destination.travelInfo.length > 0
      ? [{ id: 'travel-info', label: 'Travel info' }]
      : []),
    { id: 'cost', label: 'Cost' },
  ]

  return (
    <div>
      <DestinationHero
        destination={destination}
        category={category}
        inSeason={inSeason}
        saved={saved}
        comparing={comparing}
        onToggleWishlist={() => toggleWishlist(destination.slug)}
        onToggleCompare={() => toggleCompare(destination.slug)}
        signedIn={Boolean(user)}
      />

      {wishlistSyncError ? (
        <div className="container-page mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-marigold/40 bg-marigold/10 px-4 py-3">
          <p role="status" className="text-xs text-ink-soft">
            <strong className="font-semibold text-ink">Saved on this device.</strong> {wishlistSyncError}
          </p>
          <button type="button" onClick={retryWishlistSync} className="btn-ghost shrink-0 py-2 text-xs">
            Retry sync
          </button>
        </div>
      ) : null}

      <div className="container-page mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Main */}
        <div className="min-w-0">
          <DestinationTabs sections={sections} />

          <section id="overview" className="scroll-mt-32">
            <h2 className="font-display text-2xl text-ink">The place</h2>
            <div className="mt-3 space-y-3">
              {destination.overview.map((paragraph) => (
                <p key={paragraph.slice(0, 24)} className="text-sm leading-[1.75] text-ink-soft">
                  {paragraph}
                </p>
              ))}
            </div>
            {destination.history ? (
              <div className="mt-5 rounded-2xl border border-line bg-white/50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">History & context</p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{destination.history}</p>
              </div>
            ) : null}
          </section>

          <section id="highlights" className="mt-10 scroll-mt-32">
            <h2 className="font-display text-2xl text-ink">What makes it special</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {destination.highlights.map((highlight) => (
                <div key={highlight} className="flex items-start gap-2 rounded-xl border border-line bg-white/40 px-3 py-2.5">
                  <Star size={13} className="mt-0.5 shrink-0 fill-marigold text-marigold" />
                  <span className="text-xs leading-snug text-ink-soft">{highlight}</span>
                </div>
              ))}
            </div>
          </section>

          <section id="season" className="mt-10 scroll-mt-32">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl text-ink">When to go</h2>
                <p className="mt-1 text-xs text-ink-soft">
                  Recommended months are shaded. The current month is outlined.
                </p>
              </div>
              {seasonKnown ? (
                <Pill tone={inSeason ? 'pine' : 'saffron'}>
                  {inSeason ? `Good in ${MONTHS[month - 1]}` : `Off-season in ${MONTHS[month - 1]}`}
                </Pill>
              ) : (
                <Pill tone="outline">{SEASON_NOT_SET}</Pill>
              )}
            </div>
            <div className="mt-4 grid grid-cols-6 gap-1.5 sm:grid-cols-12">
              {MONTHS.map((label, index) => {
                const best = destination.bestMonths.includes(index + 1)
                const now = index + 1 === month
                return (
                  <div
                    key={label}
                    className={cx(
                      'rounded-lg border px-1 py-2 text-center transition',
                      best ? 'border-pine/30 bg-pine text-paper' : 'border-line bg-white/40 text-ink-mute',
                      now && 'ring-2 ring-marigold ring-offset-1 ring-offset-paper',
                    )}
                  >
                    <p className="text-[11px] font-medium">{label.slice(0, 3)}</p>
                    <p className={cx('mt-0.5 text-[11px] uppercase tracking-wider', best ? 'text-paper/60' : 'text-ink-mute/70')}>
                      {best ? 'good' : 'off'}
                    </p>
                  </div>
                )
              })}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
              Best months: <strong className="font-medium text-ink">{monthsLabel(destination.bestMonths)}</strong>. The
              live forecast below covers the next seven days; seasonal normals fill in when dates fall beyond the
              forecast window.
            </p>
          </section>

          <section id="activities" className="mt-10 scroll-mt-32">
            <h2 className="font-display text-2xl text-ink">Things to experience</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {destination.activities.map((activity) => (
                <li key={activity} className="flex items-start gap-2 text-sm text-ink-soft">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-saffron" />
                  {activity}
                </li>
              ))}
            </ul>
          </section>

          <section id="food" className="mt-10 scroll-mt-32">
            <h2 className="flex items-center gap-2 font-display text-2xl text-ink">
              <UtensilsCrossed size={18} className="text-clay" /> Eat this
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {destination.food.map((dish) => (
                <span key={dish} className="rounded-full border border-line bg-white/55 px-3.5 py-2 text-xs text-ink-soft">
                  {dish}
                </span>
              ))}
            </div>
          </section>

          <section id="essentials" className="mt-10 scroll-mt-32">
            <h2 className="flex items-center gap-2 font-display text-2xl text-ink">
              <Backpack size={18} className="text-pine" /> Travel essentials
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {destination.essentials.map((item) => (
                <div key={item} className="flex items-start gap-2 rounded-xl border border-line bg-white/40 px-3 py-2.5">
                  <ShieldCheck size={13} className="mt-0.5 shrink-0 text-pine-3" />
                  <span className="text-xs leading-snug text-ink-soft">{item}</span>
                </div>
              ))}
            </div>
            {destination.permit ? (
              <div className="mt-3 rounded-xl border border-marigold/40 bg-marigold/10 p-3.5">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7a5410]">
                  <Ticket size={12} /> Permit required
                </p>
                <p className="mt-1 text-xs font-medium text-ink">{destination.permit.name}</p>
                <p className="mt-0.5 text-[11px] text-ink-soft">
                  About {npr(destination.permit.cost)} per person.
                  {destination.permit.note ? ` ${destination.permit.note}.` : ''}
                </p>
              </div>
            ) : null}
          </section>

          {destination.travelInfo && destination.travelInfo.length > 0 ? (
            <DestinationTravelInfoSection travelInfo={destination.travelInfo} />
          ) : null}

          <section id="cost" className="mt-10 scroll-mt-32">
            <h2 className="flex items-center gap-2 font-display text-2xl text-ink">
              <Wallet size={18} className="text-pine" /> What it costs
            </h2>
            {estimate ? (
              <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-white/55">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper-2/50 px-4 py-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.08em] text-ink-mute">Typical estimate</p>
                    <p className="mt-0.5 font-display text-xl leading-none text-ink">
                      {npr(estimate.breakdown.perPerson)}{' '}
                      <span className="font-sans text-[11px] font-normal text-ink-soft">per person</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-[0.08em] text-ink-mute">For {estimate.travelers} travellers</p>
                    <p className="mt-0.5 text-sm font-medium text-ink">{npr(estimate.breakdown.group)}</p>
                  </div>
                </div>
                <div className="divide-y divide-line/70">
                  {estimate.breakdown.lines.map((line) => (
                    <div key={line.key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                      <div>
                        <p className="font-medium text-ink">{line.label}</p>
                        <p className="text-[11px] text-ink-mute">{line.detail}</p>
                      </div>
                      <p className="shrink-0 text-ink-soft">{npr(line.perPerson)}</p>
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-3 bg-paper-2/40 px-4 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-ink">Contingency (8%)</p>
                      <p className="text-[11px] text-ink-mute">Weather delays, extra nights and price changes</p>
                    </div>
                    <p className="shrink-0 text-ink-soft">{npr(estimate.breakdown.contingency)}</p>
                  </div>
                </div>
                <div className="bg-paper-2/30 px-4 py-2.5 text-[11px] leading-relaxed text-ink-mute">
                  Based on {estimate.days} days from {origin.name} by {estimate.route.mode.toLowerCase()}, mid-range
                  stays. Excludes international flights and personal shopping. Build a plan to adjust days, travellers
                  and comfort level.
                </div>
              </div>
            ) : (
              <p className="mt-3 rounded-2xl border border-line bg-white/55 p-4 text-sm text-ink-soft">
                {NOT_PRICED} — no suggested stay or daily cost has been published for this place yet, so we do not show
                an estimate rather than invent one.
              </p>
            )}
          </section>

          <section className="mt-10">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-ink">Scenes from the route</h2>
              <span className="text-[11px] uppercase tracking-[0.08em] text-ink-mute">Illustrated</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[0, 1, 2].map((index) => (
                <div key={index} className="overflow-hidden rounded-xl border border-line">
                  <ScenicArt
                    scene={{
                      ...destination.scene,
                      seed: destination.scene.seed + index * 11,
                      sky: (['dawn', 'clear', 'dusk'] as const)[index],
                    }}
                    className="h-24 w-full sm:h-32"
                  />
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-ink-mute">
              Original artwork generated for PathYatra rather than stock photography. It is indicative of the landscape,
              not a literal view.
            </p>
          </section>

          <DestinationReviewsSection
            destinationSlug={destination.slug}
            destinationName={destination.name}
            reviews={destinationReviews}
            approvedCount={approvedReviews}
            averageRating={averageRating}
            error={reviewsError}
            onRetry={retryReviews}
          />
        </div>

        {/* Sidebar */}
        <aside className="min-w-0 space-y-3 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line bg-white/60 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">At a glance</p>
            <dl className="mt-3 space-y-2.5">
              {[
                { icon: CalendarDays, label: 'Best season', value: monthsLabel(destination.bestMonths) },
                { icon: Clock, label: 'Suggested stay', value: stayLabel(destination.minDays, destination.maxDays) },
                { icon: Mountain, label: 'Difficulty', value: destination.difficulty },
                { icon: Compass, label: 'Category', value: category.label },
                ...(destination.altitude
                  ? [{ icon: Mountain, label: 'Maximum altitude', value: `${destination.altitude.toLocaleString('en-IN')} m` }]
                  : []),
                { icon: Wallet, label: 'From, per day', value: costPerDayLabel(destination.costPerDay) },
              ].map((row) => {
                const Icon = row.icon
                return (
                  <div key={row.label} className="flex items-start justify-between gap-3 text-xs">
                    <dt className="flex items-center gap-1.5 text-ink-mute">
                      <Icon size={13} /> {row.label}
                    </dt>
                    <dd className="text-right font-medium text-ink">{row.value}</dd>
                  </div>
                )
              })}
            </dl>
            <Link to={`/plan?destination=${destination.slug}`} className="btn-primary mt-4 w-full">
              Begin Your Yatra <ArrowRight size={14} />
            </Link>
            <p className="mt-2 text-center text-[11px] text-ink-mute">
              You can explore and compare freely. Sign in only to save.
            </p>
          </div>

          <WeatherPanel destination={destination} />

          <DestinationMapCard destination={destination} />

          <div className="rounded-2xl border border-line bg-paper-2/60 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">Plan from</p>
            <p className="mt-1 text-xs text-ink-soft">
              Your saved starting point is <strong className="font-medium text-ink">{origin.name}</strong>. Change it in
              your profile or in the planner.
            </p>
          </div>
        </aside>
      </div>

      <section className="container-page mt-16">
        <SectionHeading
          eyebrow="Keep going"
          title="Places that pair well with this one"
          action={
            <Link to="/explore" className="btn-ghost">
              Explore more <ArrowRight size={14} />
            </Link>
          }
        />
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((item) => (
            <DestinationCard key={item.slug} destination={item} dense />
          ))}
        </div>
      </section>
    </div>
  )
}
