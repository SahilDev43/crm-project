import { X, type LucideIcon } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'

/*
 * Building blocks for "view details" popups.
 *
 *   <DetailModal title="..." subtitle="..." media={<Avatar .../>} pills={...}
 *                actions={...} footerNote="Lead #15" onClose={...}>
 *     <DetailSection title="Contact">
 *       <DetailGrid>
 *         <DetailTile icon={Mail} label="Email" value={lead.email} />
 *       </DetailGrid>
 *     </DetailSection>
 *     <DetailSection title="Tracking">
 *       <DetailRows rows={[['IP address', lead.ip]]} />
 *     </DetailSection>
 *   </DetailModal>
 *
 * Tiles and rows with an empty value are left out, so a popup only shows
 * what the record actually has.
 */

const widths = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
}

interface DetailModalProps {
  title: string
  subtitle?: ReactNode
  /** Avatar, logo or icon shown beside the title. */
  media?: ReactNode
  /** Status pills and chips under the subtitle. */
  pills?: ReactNode
  /** Buttons under the header, e.g. "Send email". */
  actions?: ReactNode
  /** Small grey text at the left of the footer, e.g. "Lead #15". */
  footerNote?: ReactNode
  /** Extra footer buttons, placed before Close. */
  footer?: ReactNode
  size?: keyof typeof widths
  onClose: () => void
  children: ReactNode
}

export function DetailModal({
  title,
  subtitle,
  media,
  pills,
  actions,
  footerNote,
  footer,
  size = 'lg',
  onClose,
  children,
}: DetailModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`flex max-h-[90vh] w-full ${widths[size]} flex-col overflow-hidden rounded-xl bg-white shadow-xl`}
      >

        <div className="relative bg-gradient-to-b from-slate-50 to-white px-6 pb-5 pt-6">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
          >
            <X size={18} />
          </button>

          <div className="flex items-start gap-4 pr-10">
            {media}

            <div className="min-w-0">
              <h2 className="truncate text-xl font-semibold tracking-tight text-slate-900">{title}</h2>

              {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}

              {pills && <div className="mt-3 flex flex-wrap items-center gap-2">{pills}</div>}
            </div>
          </div>

          {actions && <div className="mt-5 flex flex-wrap gap-2">{actions}</div>}
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto border-t border-slate-200 bg-slate-50/60 px-6 py-5">
          {children}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-6 py-3.5">
          <p className="text-xs text-slate-400">{footerNote}</p>

          <div className="flex items-center gap-2">
            {footer}

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Square icon badge for the header when there is no avatar or logo. */
export function DetailIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white">
      <Icon size={24} />
    </span>
  )
}

/** Neutral chip for the header pills row, e.g. a source or a type. */
export function DetailChip({ icon: Icon, children }: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
      {Icon && <Icon size={12} className="text-slate-400" />}
      {children}
    </span>
  )
}

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</h3>
      {children}
    </section>
  )
}

export function DetailGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-2.5 sm:grid-cols-2">{children}</div>
}

interface DetailTileProps {
  icon: LucideIcon
  label: string
  value: ReactNode
  /** Makes the value a link. */
  href?: string
  /** Show the tile with a dash when the value is empty, instead of hiding it. */
  keepEmpty?: boolean
}

export function DetailTile({ icon: Icon, label, value, href, keepEmpty }: DetailTileProps) {
  const isEmpty = value === null || value === undefined || value === ''

  if (isEmpty && !keepEmpty) return null

  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
        <Icon size={15} />
      </span>

      <div className="min-w-0">
        <p className="text-[11px] font-medium text-slate-500">{label}</p>

        {isEmpty ? (
          <p className="text-sm text-slate-400">—</p>
        ) : href ? (
          <a href={href} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium text-blue-600 hover:underline">
            {value}
          </a>
        ) : (
          <div className="break-words text-sm font-medium text-slate-900">{value}</div>
        )}
      </div>
    </div>
  )
}

/** Free text (a message, notes, a description) in a card. */
export function DetailText({ icon: Icon, children }: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
      {Icon && <Icon size={16} className="mt-0.5 shrink-0 text-slate-400" />}
      <div className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{children}</div>
    </div>
  )
}

/** Compact label/value list for secondary facts. Empty rows are left out. */
export function DetailRows({ rows }: { rows: [string, ReactNode][] }) {
  const filled = rows.filter(([, value]) => value !== null && value !== undefined && value !== '')

  if (filled.length === 0) return null

  return (
    <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
      {filled.map(([label, value]) => (
        <div key={label} className="flex items-center gap-4 px-4 py-2.5">
          <dt className="w-36 shrink-0 text-xs font-medium text-slate-500">{label}</dt>
          <dd className="min-w-0 flex-1 truncate text-sm text-slate-800">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
