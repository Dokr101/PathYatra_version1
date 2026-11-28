import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import logoFull from '../assets/logo.png'
import { useAuth } from '../context/AuthContext'
import { CATEGORIES } from '../data/taxonomy'

type FooterLink = { label: string; to: string; authOnly?: boolean }

const COLUMNS: Array<{ title: string; links: FooterLink[] }> = [
  {
    title: 'Explore',
    links: [
      { label: 'All destinations', to: '/explore' },
      { label: 'Hidden gems', to: '/explore?gems=1' },
      { label: 'Interactive map', to: '/map' },
      { label: 'Destinations in season', to: '/explore?season=1' },
    ],
  },
  {
    title: 'Plan',
    links: [
      { label: 'Plan your yatra', to: '/plan' },
      { label: 'Budget planner', to: '/budget', authOnly: true },
      { label: 'Compare destinations', to: '/explore?compare=1' },
      { label: 'Mero Yatra', to: '/mero-yatra' },
    ],
  },
  {
    title: 'Community',
    links: [
      { label: 'Travel reviews', to: '/reviews' },
      { label: 'Local guides', to: '/reviews#guides' },
      { label: 'Help & support', to: '/help' },
      { label: 'My profile', to: '/profile' },
    ],
  },
]

export function Footer() {
  const { user } = useAuth()

  return (
    <footer className="no-print mt-24 border-t border-line bg-paper-2/60">
      <div className="container-page py-14">
        <div className="grid gap-10 md:grid-cols-[1.3fr_repeat(3,0.8fr)]">
          <div>
            <Link to="/" aria-label="PathYatra home" className="inline-block">
              <img src={logoFull} alt="PathYatra — Let the path find you" className="w-44" />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-soft">
              A Nepal-first travel companion. Discover the country, shape honest itineraries, and carry your plans with
              you before, during and after the journey.
            </p>
            <p className="mt-5 flex items-center gap-1.5 text-[11px] text-ink-mute">
              Built for Nepal <Heart size={11} className="fill-saffron text-saffron" /> with respect for the trail.
            </p>
          </div>

          {COLUMNS.map((column) => {
            const visibleLinks = column.links.filter((link) => !link.authOnly || Boolean(user))
            return (
              <div key={column.title}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">{column.title}</p>
                <ul className="mt-3 space-y-2">
                  {visibleLinks.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.to}
                        className="inline-flex items-center gap-1 text-sm text-ink-soft transition hover:text-pine"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>

        <div className="mt-12 grid gap-6 border-t border-line pt-8 lg:grid-cols-[1fr_auto]">
          <div className="max-w-3xl space-y-2 text-[11px] leading-relaxed text-ink-mute">
            <p>
              <strong className="font-semibold text-ink-soft">Planning estimates, not bookings.</strong> Costs and drive
              times are modelled from typical mid-range 2026 prices and road distances. They are indicative only and
              should be confirmed with operators before payment.
            </p>
            <p>
              <strong className="font-semibold text-ink-soft">Weather and advisories.</strong> Live forecasts come from
              Open-Meteo and are timestamped. The advisory feed in this build is a curated sample with confidence labels;
              it is not an official road-closure service. Always check the Department of Roads, Nepal Tourism Board and
              local conditions before travel.
            </p>
            <p>
              Every published destination has a supplied photograph; an illustration appears only for a newly added place
              that has no image yet. Reviews are community contributions unless a reliable verification method exists.
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-x-4 gap-y-1.5">
            {CATEGORIES.map((category, index) => (
              <span key={category.id} className="flex items-center gap-1">
                {index > 0 && <span className="text-line">·</span>}
                <Link
                  to={`/explore?category=${category.id}`}
                  className="text-[11px] text-ink-soft transition hover:text-pine"
                >
                  {category.short}
                </Link>
              </span>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-[11px] text-ink-mute">
          <p>© 2026 PathYatra · Kathmandu, Nepal</p>
          <p>Navigate Nepal with better information.</p>
        </div>
      </div>
    </footer>
  )
}
