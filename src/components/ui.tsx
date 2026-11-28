import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Star, X } from 'lucide-react'
import { cx } from '../lib/format'

/** Elements a dialog can legitimately move focus to. */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.hasAttribute('hidden') && element.getAttribute('aria-hidden') !== 'true',
  )
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx('eyebrow', className)}>{children}</p>
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: string
  title: ReactNode
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cx('flex flex-wrap items-end justify-between gap-6', className)}>
      <div className="max-w-2xl">
        {eyebrow ? <Eyebrow className="mb-3">{eyebrow}</Eyebrow> : null}
        <h2 className="text-[clamp(1.8rem,3.4vw,2.9rem)] leading-[1.04] text-ink">{title}</h2>
        {description ? <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export function Pill({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'pine' | 'saffron' | 'marigold' | 'gold' | 'clay' | 'outline'
  className?: string
}) {
  const tones = {
    neutral: 'bg-paper-2 text-ink-soft border-transparent',
    pine: 'bg-pine text-paper border-transparent',
    saffron: 'bg-saffron-soft text-clay border-transparent',
    marigold: 'bg-gold-soft text-[#b97300] border-transparent',
    gold: 'bg-gold-soft text-[#b97300] border-transparent',
    clay: 'bg-[#f3dcd4] text-clay border-transparent',
    outline: 'bg-transparent text-ink-soft border-line',
  }
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Rating({ value, size = 14, showValue = false }: { value: number; size?: number; showValue?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          className={star <= Math.round(value) ? 'fill-marigold text-marigold' : 'text-paper-3'}
          strokeWidth={1.5}
        />
      ))}
      {showValue ? <span className="ml-1 text-xs font-medium text-ink-soft">{value.toFixed(1)}</span> : null}
    </span>
  )
}

export function Stat({
  value,
  label,
  hint,
  className,
}: {
  value: ReactNode
  label: string
  hint?: string
  className?: string
}) {
  return (
    <div className={cx('rounded-2xl border border-line bg-white/55 px-4 py-3', className)}>
      <p className="font-display text-2xl leading-none text-ink">{value}</p>
      <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-ink-mute">{label}</p>
      {hint ? <p className="mt-1 text-[11px] text-ink-mute">{hint}</p> : null}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-3xl border border-dashed border-paper-3 bg-white/40 px-6 py-14 text-center">
      {icon ? <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-paper-2 text-pine">{icon}</div> : null}
      <h3 className="font-display text-2xl text-ink">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">{description}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  wide = false,
  footer,
  hideHeader = false,
  className,
  contentClassName,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  wide?: boolean
  footer?: ReactNode
  hideHeader?: boolean
  className?: string
  contentClassName?: string
}) {
  const [rendered, setRendered] = useState(open)
  const [closing, setClosing] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  /** Whatever had focus before the dialog opened, so it can get it back. */
  const triggerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (open) {
      setRendered(true)
      setClosing(false)
      return undefined
    }
    if (!rendered) return undefined

    setClosing(true)
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200
    const timer = window.setTimeout(() => {
      setRendered(false)
      setClosing(false)
    }, duration)
    return () => window.clearTimeout(timer)
  }, [open, rendered])

  // The dialog is portaled to <body>, so the app root can be inert while it is
  // open: everything behind the overlay leaves the tab order and the a11y tree.
  useEffect(() => {
    if (!open) return undefined
    const root = document.getElementById('root')
    if (!root) return undefined
    const wasInert = root.hasAttribute('inert')
    root.setAttribute('inert', '')
    return () => {
      if (!wasInert) root.removeAttribute('inert')
    }
  }, [open])

  // Move focus into the dialog on open and hand it back to the trigger on close.
  useEffect(() => {
    if (!open || !rendered) return undefined
    const dialog = dialogRef.current
    if (!dialog) return undefined
    triggerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const [first] = focusables(dialog)
    ;(first ?? dialog).focus()

    return () => {
      const trigger = triggerRef.current
      triggerRef.current = null
      if (trigger?.isConnected) trigger.focus()
    }
  }, [open, rendered])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab') return

      const dialog = dialogRef.current
      if (!dialog) return
      const items = focusables(dialog)
      if (items.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }

      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      const outside = !(active instanceof HTMLElement) || !dialog.contains(active)
      const wrapBackwards = event.shiftKey && (outside || active === first)
      const wrapForwards = !event.shiftKey && (outside || active === last)
      if (wrapBackwards || wrapForwards) {
        event.preventDefault()
        ;(wrapBackwards ? last : first).focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!rendered) return null

  return createPortal(
    <div
      aria-hidden={closing}
      inert={closing}
      className={cx(
        'motion-overlay fixed inset-0 z-[80] flex items-end justify-center bg-ink/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6',
        closing && 'pointer-events-none motion-overlay-exit',
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        className="absolute inset-0 cursor-default"
        aria-label="Close"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cx(
          'motion-dialog relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-line bg-paper shadow-lift sm:rounded-3xl',
          closing && 'motion-dialog-exit',
          wide ? 'sm:max-w-4xl' : 'sm:max-w-lg',
          className,
        )}
      >
        {!hideHeader ? (
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div>
              <h2 className="font-display text-2xl leading-tight text-ink">{title}</h2>
              {description ? <p className="mt-1 text-sm text-ink-soft">{description}</p> : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-line p-2 text-ink-soft transition hover:bg-paper-2"
              aria-label="Close dialog"
            >
              <X size={16} />
            </button>
          </div>
        ) : null}
        <div className={cx('px-6 py-5', contentClassName)}>{children}</div>
        {footer ? <div className="border-t border-line bg-paper-2/50 px-6 py-4">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-[11px] text-ink-mute">{hint}</span> : null}
    </label>
  )
}

export function ChoiceGrid<T extends string>({
  options,
  value,
  onChange,
  columns = 2,
}: {
  options: Array<{ value: T; label: string; hint?: string }>
  value: T
  onChange: (value: T) => void
  columns?: 2 | 3 | 4
}) {
  const cols = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }[columns]
  return (
    <div className={cx('grid grid-cols-1 gap-2.5', cols)}>
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={cx(
              'rounded-2xl border px-4 py-3 text-left transition',
              active
                ? 'border-pine bg-pine text-paper shadow-[0_10px_30px_-22px_rgba(30,61,51,0.9)]'
                : 'border-line bg-white/60 text-ink hover:border-pine-3',
            )}
          >
            <span className="block text-sm font-medium">{option.label}</span>
            {option.hint ? (
              <span className={cx('mt-0.5 block text-[11px] leading-snug', active ? 'text-paper/70' : 'text-ink-mute')}>
                {option.hint}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' | 'success' }) {
  const tones = {
    info: 'border-mist/40 bg-mist/10 text-ink-soft',
    warn: 'border-marigold/50 bg-marigold/10 text-ink-soft',
    success: 'border-pine-3/40 bg-pine/5 text-ink-soft',
  }
  return <div className={cx('motion-feedback rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed', tones[tone])}>{children}</div>
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-paper-2', className)} />
}
