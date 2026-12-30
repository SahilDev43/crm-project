import type { LucideIcon } from 'lucide-react'

// Shown inside a table card when there is nothing to list.

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  hint?: string
}

function EmptyState({ icon: Icon, title, hint }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon size={22} />
      </span>
      <p className="mt-4 text-sm font-semibold text-slate-900">{title}</p>
      {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
    </div>
  )
}

export default EmptyState
