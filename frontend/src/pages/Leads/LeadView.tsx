import {
  Building2,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Phone,
  Sparkles,
  Tag,
} from 'lucide-react'

import Avatar from '../../components/ui/Avatar'
import {
  DetailChip,
  DetailGrid,
  DetailModal,
  DetailRows,
  DetailSection,
  DetailText,
  DetailTile,
} from '../../components/ui/DetailModal'
import StatusPill from '../../components/ui/StatusPill'
import { formatDateTime } from '../../lib/format'
import type { Company } from '../../types/company'
import type { Lead } from '../../types/lead'
import { leadName, leadStatusTone } from './leadDisplay'

interface LeadViewProps {
  lead: Lead
  company: Company | undefined
  onClose: () => void
}

function asUrl(value: string | null) {
  if (!value) return undefined

  return /^https?:\/\//i.test(value) ? value : `https://${value}`
}

function LeadView({ lead, company, onClose }: LeadViewProps) {
  const name = leadName(lead)
  const location = [lead.city, lead.country].filter(Boolean).join(', ')
  const phone = [lead.country_code, lead.phone].filter(Boolean).join(' ')

  const hasContact = lead.email || phone || lead.skype_whatsapp || lead.website_url || location
  const hasEnquiry = lead.client_company_name || lead.industry || lead.interested || lead.tag
  const hasTracking =
    lead.link || lead.first_page || lead.pre_page || lead.utm_source || lead.utm_medium ||
    lead.utm_campaign || lead.utm_term || lead.ip || lead.external_lead_id

  return (
    <DetailModal
      title={name}
      subtitle={`${company?.name ?? `Company #${lead.company_id}`} · Received ${formatDateTime(lead.created_at)}`}
      media={<Avatar name={name} size="lg" />}
      pills={
        <>
          <StatusPill label={lead.status?.name ?? 'No status'} tone={leadStatusTone(lead)} />
          {lead.is_converted && <StatusPill label="Converted to deal" tone="green" />}
          {lead.source && <DetailChip icon={Globe}>{lead.source}</DetailChip>}
          {lead.lead_type && <DetailChip>{lead.lead_type.replace(/_/g, ' ')}</DetailChip>}
        </>
      }
      actions={
        (lead.email || lead.phone) && (
          <>
            {lead.email && (
              <a href={`mailto:${lead.email}`} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800">
                <Mail size={15} />
                Send email
              </a>
            )}
            {lead.phone && (
              <a href={`tel:${phone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Phone size={15} />
                Call
              </a>
            )}
          </>
        )
      }
      footerNote={`Lead #${lead.id}`}
      onClose={onClose}
    >
      {lead.message && (
        <DetailSection title="Message">
          <DetailText icon={MessageSquareText}>{lead.message}</DetailText>
        </DetailSection>
      )}

      {hasContact && (
        <DetailSection title="Contact">
          <DetailGrid>
            <DetailTile icon={Mail} label="Email" value={lead.email} href={lead.email ? `mailto:${lead.email}` : undefined} />
            <DetailTile icon={Phone} label="Phone" value={phone} />
            <DetailTile icon={MessageCircle} label="Skype / WhatsApp" value={lead.skype_whatsapp} />
            <DetailTile icon={Globe} label="Website" value={lead.website_url} href={asUrl(lead.website_url)} />
            <DetailTile icon={MapPin} label="Location" value={location} />
          </DetailGrid>
        </DetailSection>
      )}

      {hasEnquiry && (
        <DetailSection title="Enquiry">
          <DetailGrid>
            <DetailTile icon={Building2} label="Client company" value={lead.client_company_name} />
            <DetailTile icon={Sparkles} label="Interested in" value={lead.interested} />
            <DetailTile icon={Building2} label="Industry" value={lead.industry} />
            <DetailTile icon={Tag} label="Tag" value={lead.tag} />
          </DetailGrid>
        </DetailSection>
      )}

      {hasTracking && (
        <DetailSection title="Where it came from">
          <DetailRows
            rows={[
              ['Form page', lead.link],
              ['First page', lead.first_page],
              ['Previous page', lead.pre_page],
              ['UTM source', lead.utm_source],
              ['UTM medium', lead.utm_medium],
              ['UTM campaign', lead.utm_campaign],
              ['UTM term', lead.utm_term],
              ['IP address', lead.ip],
              ['External ID', lead.external_lead_id],
            ]}
          />
        </DetailSection>
      )}
    </DetailModal>
  )
}

export default LeadView
