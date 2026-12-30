import { AlertTriangle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { FormError } from './FormModal'

/*
 * Small "are you sure?" popup for delete, cancel, revoke and similar actions.
 *
 *   <ConfirmModal title="Delete role?" confirmLabel="Delete Role" busyLabel="Deleting..."
 *                 busy={loading} error={error} onConfirm={handleDelete} onClose={onClose}>
 *     <strong>{role.name}</strong> will be removed. This cannot be undone.
 *   </ConfirmModal>
 */

const tones = {
  danger: {
    icon: 'bg-red-50 text-red-600 ring-red-100',
    button: 'bg-red-600 hover:bg-red-700',
  },
  warning: {
    icon: 'bg-amber-50 text-amber-600 ring-amber-100',
    button: 'bg-amber-600 hover:bg-amber-700',
  },
  primary: {
    icon: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    button: 'bg-emerald-600 hover:bg-emerald-700',
  },
}

interface ConfirmModalProps {
  title: string
  /** What will happen, in a sentence. Wrap the record's name in <strong>. */
  children: ReactNode
  confirmLabel: string
  busyLabel?: string
  cancelLabel?: string
  tone?: keyof typeof tones
  icon?: LucideIcon
  busy?: boolean
  /** Disables only the confirm button. */
  confirmDisabled?: boolean
  error?: ReactNode
  /** Use when this popup opens on top of another popup. */
  stacked?: boolean
  onConfirm: () => void
  onClose: () => void
}

function ConfirmModal({
  title,
  children,
  confirmLabel,
  busyLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  icon: Icon = AlertTriangle,
  busy = false,
  confirmDisabled = false,
  error,
  stacked = false,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  return (
    <div className={`fixed inset-0 flex items-center justify-center bg-black/50 p-4 ${stacked ? 'z-[70]' : 'z-50'}`}>
      <div role="alertdialog" aria-modal="true" aria-label={title} className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-xl">

        <span className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ring-8 ${tones[tone].icon}`}>
          <Icon size={22} />
        </span>

        <h2 className="mt-5 text-lg font-semibold tracking-tight text-slate-900">{title}</h2>

        <div className="mt-2 text-sm leading-6 text-slate-600 [&_strong]:font-semibold [&_strong]:text-slate-900">
          {children}
        </div>

        {error && (
          <div className="mt-4 text-left">
            <FormError>{error}</FormError>
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
            className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone].button}`}
          >
            {busy ? (busyLabel ?? 'Working...') : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ConfirmModal
