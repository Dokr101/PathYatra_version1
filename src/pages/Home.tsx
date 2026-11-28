import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Compass,
  Map as MapIcon,
  Route,
  Search,
  Wallet,
} from 'lucide-react'
import {
  FEATURED_SLUGS,
  destinationsInSeasonFromList,
  usePublicDestinations,
} from '../lib/publicDestinations'
import { categoryPhoto, editorialHeroPhoto, type DestinationPhoto } from '../data/destinationImages'
import { CATEGORIES, MONTHS, SEASONS } from '../data/taxonomy'
import { useAuth } from '../context/AuthContext'
import { DestinationCard } from '../components/DestinationCard'
import { LandingHeader } from '../components/LandingHeader'
import { MapView } from '../components/MapViewLazy'
import { staggerDelay, useRevealOnScroll } from '../lib/motion'
import { cx } from '../lib/format'
import { SectionHeading } from '../components/ui'
import type { Category } from '../types'

/** Three quiet architectural principles — strictly honest, monochrome + navy accent. */
const PRINCIPLES = [
  {
    number: '01',
    icon: Route,
    title: 'Season-first routing',
    copy: 'Every itinerary weighs weather windows, terrain and travel pace into three honest route options.',
  },
  {
    number: '02',
    icon: Compass,
    title: 'Beyond the trunk trail',
    copy: 'Quiet valleys and high lakes presented alongside practical access notes and permit essentials.',
  },
  {
    number: '03',
    icon: CalendarDays,
    title: 'Carried into the trip',
    copy: 'Keep day schedules, packing checklists and place notes together in My Yatra once you sign in.',
  },
]

export function Home() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [showScrollHint, setShowScrollHint] = useState(true)
  const [categoryImages, setCategoryImages] = useState<Record<string, DestinationPhoto>>({})
  const [activeCategory, setActiveCategory] = useState<Category>(CATEGORIES[0].id)
  const reveal = useRevealOnScroll<HTMLElement>()
  const { destinations } = usePublicDestinations()

  const curated = FEATURED_SLUGS.map((slug) => destinations.find((d) => d.slug === slug)).filter(
    (d): d is NonNullable<typeof d> => Boolean(d),
  )
  const featured = (curated.length > 0 ? curated : destinations).slice(0, 3)

  // Category cards use the same lazy photo chunk as destination cards.
  useEffect(() => {
    let active = true
    Promise.all(CATEGORIES.map(async (category) => [category.id, await categoryPhoto(category.id)] as const)).then(
      (entries) => {
        if (!active) return
        const next: Record<string, DestinationPhoto> = {}
        for (const [id, photo] of entries) if (photo) next[id] = photo
        setCategoryImages(next)
      },
    )
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const onScroll = () => setShowScrollHint(window.scrollY <= 48)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const month = new Date().getMonth() + 1
  const season = SEASONS.find((item) => item.months.includes(month)) ?? SEASONS[3]
  const seasonal = destinationsInSeasonFromList(destinations, month).slice(0, 3)

  // The landscape showcase reads from the same live catalogue as the index, so
  // counts and the preview never disagree with /explore.
  const activeCategoryData = CATEGORIES.find((item) => item.id === activeCategory) ?? CATEGORIES[0]
  const activePhoto = categoryImages[activeCategory]
  const activeCount = destinations.filter((d) => d.category === activeCategory).length

  const search = (event: React.FormEvent) => {
    event.preventDefault()
    navigate(query.trim() ? `/explore?q=${encodeURIComponent(query.trim())}` : '/explore')
  }

  return (
    <div className="bg-paper">
      <LandingHeader />

      {/* ── 1. Editorial Split Gallery Hero (locked to 100svh) ──────────── */}
      <section className="home-hero relative overflow-hidden bg-paper text-ink">
        {/* Whisper-subtle sunrise warmth behind the framed Himalayan portrait */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_50%_60%_at_78%_48%,rgba(247,168,35,0.07),transparent)]"
        />

        <div className="home-hero-inner container-page relative flex h-full min-h-0 flex-col pt-[72px]">
          <div className="home-hero-content flex min-h-0 flex-1 items-center overflow-hidden py-6 lg:py-8">
            <div className="grid w-full min-h-0 items-center gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-12 xl:gap-16">
              {/* Left track — calm optical hierarchy */}
              <div className="hero-entrance min-w-0 lg:col-span-6">
                <h1 className="hero-title font-display text-[clamp(2.55rem,5.4vw,4.5rem)] leading-[0.96] tracking-[-0.035em] text-ink">
                  Let the path
                  <br />
                  find <em className="italic text-accent">you.</em>
                </h1>

                <div className="mt-5 h-[2px] w-10 rounded-full bg-gold" aria-hidden="true" />

                <p className="hero-description mt-5 max-w-[38ch] text-base leading-[1.65] text-ink-soft">
                  Seasons, terrain and honest routes across all seven provinces.
                </p>

                <form onSubmit={search} className="hero-search mt-7 w-full max-w-[460px]">
                  <div className="flex items-center gap-2 rounded-2xl border border-line bg-white p-1.5 pl-4 shadow-[0_14px_34px_-18px_rgba(17,19,24,0.16)] transition duration-200 focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10">
                    <Search size={17} className="shrink-0 text-ink-mute" />
                    <input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Where would you wander?"
                      aria-label="Search destinations, regions, or experiences"
                      className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-ink-mute"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-white transition-colors duration-200 hover:bg-accent-strong"
                    >
                      Search
                    </button>
                  </div>
                </form>

                <div className="hero-actions mt-5">
                  <Link
                    to="/plan"
                    className="group inline-flex items-center gap-2 text-sm font-medium text-ink-soft transition-colors hover:text-accent"
                  >
                    Or build a day-by-day route
                    <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>

              {/* Right track — double-matted framed photograph (no text scrims) */}
              <div className="hero-frame-wrap flex min-h-0 flex-col items-center lg:col-span-6 lg:items-end">
                <Link
                  to="/explore/ghandruk"
                  className="group block w-full max-w-[460px] rounded-[26px] border border-line bg-paper-2/90 p-2.5 shadow-[0_24px_56px_-28px_rgba(17,19,24,0.28)] transition duration-300 hover:-translate-y-0.5 hover:shadow-lift"
                >
                  <div className="hero-frame editorial-photo-frame relative w-full overflow-hidden rounded-[18px] bg-paper-3">
                    {editorialHeroPhoto ? (
                      <picture className="contents">
                        <source
                          srcSet={editorialHeroPhoto.webpSrcset}
                          sizes="(max-width: 1023px) 92vw, 440px"
                          type="image/webp"
                        />
                        <img
                          src={editorialHeroPhoto.src}
                          srcSet={editorialHeroPhoto.srcset}
                          sizes="(max-width: 1023px) 92vw, 440px"
                          width={editorialHeroPhoto.width}
                          height={editorialHeroPhoto.height}
                          alt="Stone village trail in Ghandruk leading toward sunlit Annapurna peaks"
                          fetchPriority="high"
                          className="editorial-photo motion-image h-full w-full object-cover object-[50%_38%] group-hover:scale-[1.02]"
                        />
                      </picture>
                    ) : null}
                  </div>
                  <div className="hero-frame-caption flex items-center justify-between px-2 pt-2.5 pb-0.5 text-[11px] text-ink-mute">
                    <span className="font-medium text-ink-soft">Ghandruk · Annapurna foothills</span>
                    <span className="tracking-[0.06em]">Kaski · 1,940 m</span>
                  </div>
                </Link>
              </div>
            </div>
          </div>

          <a
            href="#featured"
            onClick={(event) => {
              event.preventDefault()
              document.getElementById('featured')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
            aria-label="Scroll to explore selected destinations"
            aria-hidden={!showScrollHint}
            tabIndex={showScrollHint ? 0 : -1}
            className={`hero-scroll inline-flex shrink-0 items-center gap-2 self-center py-3 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-mute transition-opacity duration-200 hover:text-ink ${
              showScrollHint ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <ArrowDown size={13} className="scroll-hint text-accent" />
            <span>Scroll</span>
          </a>
        </div>
      </section>

      {/* ── 2. Curated Places (3-up editorial showcase — not an 8-card wall) ─ */}
      <section id="featured" ref={reveal} className="reveal container-page pt-16 sm:pt-24">
        <SectionHeading
          title="Worth setting out for"
          action={
            <Link to="/explore" className="btn-ghost">
              All destinations <ArrowUpRight size={15} />
            </Link>
          }
        />
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {featured.map((destination, index) => (
            <div
              key={destination.slug}
              className="stagger-item [&>article]:h-full"
              style={{ '--stagger': `${staggerDelay(index)}ms` } as React.CSSProperties}
            >
              <DestinationCard destination={destination} variant="editorial" />
            </div>
          ))}
        </div>
      </section>

      {/* ── 3. Explore by landscape — typographic index + one framed photograph
             (deliberately not a second photo-card grid after section 2) ─────── */}
      <section ref={reveal} className="reveal container-page pt-16 sm:pt-20">
        <SectionHeading title="Explore by landscape" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
          <ul className="divide-y divide-line border-y border-line">
            {CATEGORIES.map((category, index) => {
              const active = category.id === activeCategory
              const count = destinations.filter((d) => d.category === category.id).length
              return (
                <li key={category.id}>
                  <div className="flex items-start gap-4 py-4">
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveCategory(category.id)}
                      onMouseEnter={() => setActiveCategory(category.id)}
                      onFocus={() => setActiveCategory(category.id)}
                      className="group min-w-0 flex-1 text-left"
                    >
                      <span className="flex items-baseline gap-3">
                        <span
                          className={cx(
                            'text-[11px] font-semibold tracking-[0.12em] transition-colors',
                            active ? 'text-accent' : 'text-ink-mute',
                          )}
                        >
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={cx(
                            'font-display text-xl leading-tight transition-colors sm:text-2xl',
                            active ? 'text-accent' : 'text-ink group-hover:text-accent',
                          )}
                        >
                          {category.label}
                        </span>
                      </span>
                      <span className="mt-1.5 block pl-8 text-sm leading-relaxed text-ink-soft">
                        {category.blurb}
                      </span>
                      <span className="mt-1 block pl-8 text-[11px] font-medium uppercase tracking-[0.08em] text-ink-mute">
                        {count} {count === 1 ? 'destination' : 'destinations'}
                      </span>
                    </button>
                    <Link
                      to={`/explore?category=${category.id}`}
                      aria-label={`Browse ${category.label}`}
                      className={cx(
                        'motion-icon mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors',
                        active
                          ? 'border-accent text-accent'
                          : 'border-line text-ink-mute hover:border-ink/30 hover:text-ink',
                      )}
                    >
                      <ArrowUpRight size={15} />
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>

          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-[26px] border border-line bg-paper-2/90 p-2.5 shadow-[0_24px_56px_-30px_rgba(17,19,24,0.24)]">
              <div className="editorial-photo-frame relative aspect-[16/10] overflow-hidden rounded-[18px] bg-paper-3">
                <picture className="contents">
                  <source
                    srcSet={activePhoto?.webpSrcset}
                    sizes="(max-width: 1023px) 92vw, 40vw"
                    type="image/webp"
                  />
                  <img
                    key={activeCategory}
                    src={activePhoto?.src}
                    srcSet={activePhoto?.srcset}
                    sizes="(max-width: 1023px) 92vw, 40vw"
                    alt={activeCategoryData.label}
                    loading="lazy"
                    decoding="async"
                    className="editorial-photo tab-fade h-full w-full object-cover"
                  />
                </picture>
              </div>
              <div className="flex items-center justify-between gap-4 px-2 pt-2.5 pb-0.5 text-[11px] text-ink-mute">
                <span className="font-medium text-ink-soft">{activeCategoryData.label}</span>
                <span className="tracking-[0.06em]">
                  {activeCount} {activeCount === 1 ? 'destination' : 'destinations'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. Map & Season (Budget unlocks only after sign-in) ──────────── */}
      <section ref={reveal} className="reveal reveal--fade container-page pt-20 sm:pt-24">
        <SectionHeading
          title="See the country before you choose"
          action={
            <Link to="/map" className="btn-ghost">
              Full map <MapIcon size={15} />
            </Link>
          }
        />
        <div className="mt-8 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <MapView destinations={destinations} height="430px" />
          <div className="flex flex-col justify-between gap-4 xl:h-[430px]">
            <div className="rounded-2xl border border-line bg-paper-2/75 p-6">
              <div>
                <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">
                  <CalendarDays size={12} /> Right now · {MONTHS[month - 1]}
                </p>
                <h3 className="mt-2.5 font-display text-2xl leading-tight text-ink">
                  {season.label} in Nepal
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{season.note}</p>
                {seasonal.length > 0 ? (
                  <div className="mt-4 space-y-2 border-t border-line/80 pt-3">
                    {seasonal.map((d) => (
                      <Link
                        key={d.slug}
                        to={`/explore/${d.slug}`}
                        className="flex items-center justify-between gap-2 text-xs font-medium text-ink transition-colors hover:text-accent"
                      >
                        <span className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                          {d.name}
                        </span>
                        <ArrowUpRight size={12} className="text-ink-mute" />
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            {user ? (
              <div className="rounded-2xl border border-line bg-white/75 p-5">
                <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">
                  <Wallet size={12} /> Traveller tools
                </p>
                <h3 className="mt-2 font-display text-xl leading-tight text-ink">
                  Budget planner
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                  Compare transport, lodges and daily expenses across regions.
                </p>
                <Link
                  to="/budget"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-medium text-white transition hover:bg-accent-strong"
                >
                  Open budget planner <ArrowRight size={12} />
                </Link>
              </div>
            ) : (
              <div className="rounded-2xl border border-line bg-white/75 p-5">
                <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">
                  <MapIcon size={12} /> All seven provinces
                </p>
                <h3 className="mt-2 font-display text-xl leading-tight text-ink">Explore by region</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                  Province by province, from the Terai plains to the high Himalaya.
                </p>
                <Link
                  to="/map"
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-xs font-medium text-ink transition hover:border-ink/30"
                >
                  Open the map <ArrowRight size={12} />
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── 5. Editorial Ethos (hairline strip, strict palette discipline) ─ */}
      <section ref={reveal} className="reveal container-page pt-20 sm:pt-24">
        <div className="grid gap-8 border-y border-line py-12 md:grid-cols-3 md:gap-0">
          {PRINCIPLES.map((item, index) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className={
                  index > 0 ? 'md:border-l md:border-line md:px-8' : 'md:pr-8'
                }
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[0.12em] text-ink-mute">
                    {item.number}
                  </span>
                  <Icon size={17} className="text-accent" strokeWidth={1.6} />
                </div>
                <h3 className="mt-5 font-display text-xl leading-tight text-ink">{item.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{item.copy}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* ── 6. Closing Invitation ───────────────────────────────────────── */}
      <section ref={reveal} className="reveal container-page pt-20 pb-8">
        <div className="relative overflow-hidden rounded-[26px] border border-line bg-paper-2 px-8 py-14 text-center sm:px-14">
          <div className="topo-lines absolute inset-0 opacity-40" />
          <div className="relative mx-auto max-w-2xl">
            <div className="mx-auto mb-6 h-[2px] w-10 rounded-full bg-gold" aria-hidden="true" />
            <h2 className="font-display text-[clamp(1.9rem,4vw,3rem)] leading-[1.02] text-ink">
              One destination is enough to begin.
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-ink-soft">
              Answer four quick steps to organize your route, timing and packing checklist around how you like to travel.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/plan" className="btn-primary">
                Start planning <ArrowRight size={15} />
              </Link>
              <Link to="/explore" className="btn-ghost">
                Browse destinations
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
