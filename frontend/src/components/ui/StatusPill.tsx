// Small coloured status label with a dot, e.g. "● New".

export type PillTone = 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'slate'

const tones: Record<PillTone, { pill: string; dot: string }> = {
  blue: { pill: 'bg-blue-50 text-blue-700', dot: 'bg-blue-500' },
  green: { pill: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  amber: { pill: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  red: { pill: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500' },
  violet: { pill: 'bg-violet-50 text-violet-700', dot: 'bg-violet-500' },
  slate: { pill: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
}

interface StatusPillProps {
  label: string
  tone?: PillTone
}

function StatusPill({ label, tone = 'slate' }: StatusPillProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone].pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${tones[tone].dot}`} />
      {label}
    </span>
  )
}

export default StatusPill
