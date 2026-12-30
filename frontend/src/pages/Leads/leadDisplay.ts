import type { PillTone } from '../../components/ui/StatusPill'
import type { Lead } from '../../types/lead'

// Colour for each lead status code set up by the backend seeder.
const statusTones: Record<string, PillTone> = {
  new: 'blue',
  reviewed: 'violet',
  converted: 'green',
  spam: 'amber',
  rejected: 'red',
}

export function leadStatusTone(lead: Lead): PillTone {
  return statusTones[lead.status?.code ?? ''] ?? 'slate'
}

export function leadName(lead: Lead) {
  return lead.first_name?.trim() || 'Unnamed Lead'
}
