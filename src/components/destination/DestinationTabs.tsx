export interface DestinationTabsProps {
  sections: { id: string; label: string }[]
}

/** The sticky in-page navigation for the destination guide. */
export function DestinationTabs({ sections }: DestinationTabsProps) {
  return (
    <nav className="no-print sticky top-[68px] z-30 -mx-1 mb-6 overflow-x-auto border-b border-line bg-paper/95 py-2 backdrop-blur">
      <div className="no-scrollbar flex gap-1">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="shrink-0 rounded-full px-3 py-1.5 text-[11px] text-ink-soft transition hover:bg-paper-2 hover:text-ink"
          >
            {section.label}
          </a>
        ))}
      </div>
    </nav>
  )
}
