import { AlertCircle, X, type LucideIcon } from 'lucide-react'
import type { FormEvent, ReactNode } from 'react'

/*
 * Building blocks for create / edit popups.
 *
 *   <FormModal icon={ShieldCheck} title="Add Role" subtitle="Create a new CRM role."
 *              submitLabel="Create Role" busyLabel="Creating..." busy={loading}
 *              error={error} onSubmit={handleSubmit} onClose={onClose}>
 *     <Field label="Role name" required>
 *       <input className={inputClass} ... />
 *     </Field>
 *     <FormGrid>
 *       <Field label="First name" required>...</Field>
 *       <Field label="Last name">...</Field>
 *     </FormGrid>
 *   </FormModal>
 *
 * Edit popups that fetch their record first pass `loading` (and `loadingText`).
 *
 * A form popup closes only with the X or Cancel button, never by Escape or
 * a click outside, so typed input is not lost by accident.
 */

const widths = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-6xl',
}

/** Classes for <input>, <select> and <textarea>. Focus styling is global. */
export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none'

export const buttonPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50'

export const buttonSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

interface FormModalProps {
  icon: LucideIcon
  title: string
  subtitle?: ReactNode
  size?: keyof typeof widths
  /** Error from the last submit, shown at the top of the form. */
  error?: ReactNode
  /** True while saving: disables the buttons and the close button. */
  busy?: boolean
  /** True while the record being edited is still loading: shows this text instead of the fields. */
  loading?: boolean
  loadingText?: string
  submitLabel: string
  busyLabel?: string
  /** Disables only the submit button, e.g. while required data is loading. */
  submitDisabled?: boolean
  cancelLabel?: string
  /** Extra footer content at the left, e.g. a running total. */
  footerNote?: ReactNode
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onClose: () => void
  children: ReactNode
}

export function FormModal({
  icon: Icon,
  title,
  subtitle,
  size = 'md',
  error,
  busy = false,
  loading = false,
  loadingText = 'Loading...',
  submitLabel,
  busyLabel,
  submitDisabled = false,
  cancelLabel = 'Cancel',
  footerNote,
  onSubmit,
  onClose,
  children,
}: FormModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`flex max-h-[92vh] w-full ${widths[size]} flex-col overflow-hidden rounded-xl bg-white shadow-xl`}
      >

        <div className="relative flex items-start gap-4 bg-gradient-to-b from-slate-50 to-white px-6 pb-5 pt-6 pr-14">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Icon size={20} />
          </span>

          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2>

            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto border-t border-slate-200 px-6 py-5">
            {loading ? (
              <p className="py-10 text-center text-sm text-slate-500">{loadingText}</p>
            ) : (
              <>
                {error && <FormError>{error}</FormError>}

                {children}
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <div className="min-w-0 text-sm text-slate-500">{footerNote}</div>

            <div className="flex shrink-0 items-center gap-2">
              <button type="button" onClick={onClose} disabled={busy} className={buttonSecondary}>
                {cancelLabel}
              </button>

              <button type="submit" disabled={busy || loading || submitDisabled} className={buttonPrimary}>
                {busy ? (busyLabel ?? 'Saving...') : submitLabel}
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>
  )
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
      <AlertCircle size={16} className="mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

interface FieldProps {
  label: string
  required?: boolean
  /** Small grey helper text under the input. */
  hint?: ReactNode
  /** Red validation message under the input. */
  error?: ReactNode
  className?: string
  children: ReactNode
}

/** A label, its input, and an optional hint or error line. */
export function Field({ label, required, hint, error, className, children }: FieldProps) {
  return (
    <label className={`block ${className ?? ''}`}>
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </span>

      {children}

      {error ? (
        <span className="mt-1.5 block text-xs text-red-600">{error}</span>
      ) : (
        hint && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>
      )}
    </label>
  )
}

/** Two fields side by side (stacked on small screens). */
export function FormGrid({ cols = 2, children }: { cols?: 2 | 3; children: ReactNode }) {
  return (
    <div className={cols === 3 ? 'grid gap-4 sm:grid-cols-3' : 'grid gap-4 sm:grid-cols-2'}>
      {children}
    </div>
  )
}

/** A titled group of fields inside a longer form. */
export function FormSection({ title, description, action, children }: { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-4">
      {/* No `justify-between` here: the global popup-header rule in index.css targets `.border-b.justify-between`. */}
      <div className="flex items-end gap-3 border-b border-slate-100 pb-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</h3>

          {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
        </div>

        {action}
      </div>

      {children}
    </section>
  )
}

/** Read-only summary line at the top of a form, e.g. who or what is being edited. */
export function FormContext({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
      <p className="text-[12px] font-medium text-slate-500">{label}</p>
      <div className="text-sm font-medium text-slate-900">{children}</div>
    </div>
  )
}
