import { ShieldCheck } from 'lucide-react'
import type { Destination } from '../../types'
import { cx, formatDate, safeHttpUrl } from '../../lib/format'

export interface DestinationTravelInfoSectionProps {
  travelInfo: NonNullable<Destination['travelInfo']>
}

/** Editor-maintained fees, rules and sources, each with its own freshness date. */
export function DestinationTravelInfoSection({ travelInfo }: DestinationTravelInfoSectionProps) {
  return (
    <section id="travel-info" className="mt-10 scroll-mt-32">
      <h2 className="flex items-center gap-2 font-display text-2xl text-ink">
        <ShieldCheck size={18} className="text-pine" /> Travel information
      </h2>
      <p className="mt-1 text-xs text-ink-soft">
        Maintained by the PathYatra editors. Check the source and date before relying on a fee or rule.
      </p>
      <div className="mt-3 space-y-2.5">
        {travelInfo.map((info) => {
          const sourceUrl = safeHttpUrl(info.sourceUrl)
          return (
            <article key={info.id} className="rounded-xl border border-line bg-white/50 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-ink">{info.title}</p>
                <span
                  className={cx(
                    'rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em]',
                    info.statusLabel === 'VERIFIED'
                      ? 'border-pine/30 bg-pine/10 text-pine'
                      : info.statusLabel === 'ESTIMATE'
                        ? 'border-marigold/40 bg-marigold/15 text-[#7a5410]'
                        : 'border-line bg-paper-2 text-ink-mute',
                  )}
                >
                  {info.statusLabel.replaceAll('_', ' ')}
                </span>
                {info.category ? <span className="chip">{info.category}</span> : null}
              </div>
              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-ink-soft">{info.content}</p>
              <p className="mt-2 text-[11px] text-ink-mute">
                {sourceUrl ? (
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-pine hover:underline"
                  >
                    {info.sourceName || 'Source'}
                  </a>
                ) : (
                  info.sourceName || 'No source listed'
                )}
                {info.lastVerifiedAt ? ` · checked ${formatDate(info.lastVerifiedAt)}` : ''}
                {info.validUntil ? ` · valid until ${formatDate(info.validUntil)}` : ''}
              </p>
            </article>
          )
        })}
      </div>
    </section>
  )
}
