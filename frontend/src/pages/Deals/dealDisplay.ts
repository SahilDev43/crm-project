import type { PillTone } from '../../components/ui/StatusPill'
import type { DealStatus } from '../../types/deal'

// Deal statuses are set up in the backend, so the colour is picked from
// the status code/name. Anything not recognised stays neutral.
export function dealStatusTone(status: DealStatus | undefined): PillTone {
  if (!status) return 'slate'

  const text = `${status.code} ${status.name}`.toLowerCase()

  if (/lost|reject|cancel|declin|dead/.test(text)) return 'red'
  if (/won|success|complete|accept/.test(text)) return 'green'
  if (/meeting|negotiat|proposal|follow|progress|pending|hold/.test(text)) return 'amber'
  if (/new|open|fresh|queue/.test(text)) return 'blue'

  return 'slate'
}
