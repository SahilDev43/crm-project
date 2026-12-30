import { useEffect, useState } from 'react'
import { Handshake } from 'lucide-react'

import { Field, FormGrid, FormModal, FormSection, inputClass } from '../../components/ui/FormModal'

import {
  createDeal,
  getAssignableUsers,
  type DealAssignableUser,
  getDealPlatforms,
  getDealProjectTypes,
  getDealStatuses,
} from '../../api/deals'
import type { DealCreate, DealMasterData, DealStatus } from '../../types/deal'
import type { Lead } from '../../types/lead'

interface DealFromLeadFormProps {
  lead: Lead
  companyName: string
  onClose: () => void
  onSuccess: () => void
}

const numberOrUndefined = (value: string): number | undefined => {
  const parsed = Number(value)
  return value === '' || !Number.isInteger(parsed) ? undefined : parsed
}

const textOrUndefined = (value: string): string | undefined =>
  value.trim() || undefined

function DealFromLeadForm({ lead, companyName, onClose, onSuccess }: DealFromLeadFormProps) {
  const initialClientName = lead.client_company_name?.trim() || lead.first_name?.trim() || ''
  const [title, setTitle] = useState(initialClientName)
  const [clientName, setClientName] = useState(initialClientName)
  const [projectTypeId, setProjectTypeId] = useState('')
  const [platformId, setPlatformId] = useState('')
  const [budget, setBudget] = useState('')
  const [meetingTime, setMeetingTime] = useState('')
  const [assignedTo, setAssignedTo] = useState('')
  const [contactEmail, setContactEmail] = useState(lead.email ?? '')
  const [contactPhone, setContactPhone] = useState(lead.phone ?? '')
  const [users, setUsers] = useState<DealAssignableUser[]>([])
  const [projectTypes, setProjectTypes] = useState<DealMasterData[]>([])
  const [platforms, setPlatforms] = useState<DealMasterData[]>([])
  const [statuses, setStatuses] = useState<DealStatus[]>([])
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadUsers = async () => {
      try {
        // Only people whose role works on this company's deals.
        setUsers(await getAssignableUsers(lead.company_id))
      } catch {
        // Assignment is optional, so a failed user lookup does not block creation.
      } finally {
        setLoadingUsers(false)
      }
    }

    loadUsers()
  }, [lead.company_id])

  // Project types, platforms and the starting status come from the deal
  // master data; each list is optional except the statuses.
  useEffect(() => {
    const loadOptions = async () => {
      const [projectTypeData, platformData, statusData] = await Promise.allSettled([
        getDealProjectTypes(),
        getDealPlatforms(),
        getDealStatuses(),
      ])

      if (projectTypeData.status === 'fulfilled') setProjectTypes(projectTypeData.value)
      if (platformData.status === 'fulfilled') setPlatforms(platformData.value)

      if (statusData.status === 'fulfilled') {
        setStatuses(statusData.value)
      } else {
        setError('Unable to load deal statuses. Please close and try again.')
      }

      setLoadingOptions(false)
    }

    loadOptions()
  }, [])

  // New deals start "In Queue"; fall back to the first active status.
  const initialStatus =
    statuses.find((status) => status.code === 'in_queue' && status.is_active) ??
    statuses.find((status) => status.is_active)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!title.trim() || !clientName.trim()) {
      setError('Title and client name are required.')
      return
    }

    if (!initialStatus) {
      setError('No deal status is available for a new deal.')
      return
    }

    try {
      setLoading(true)
      setError('')

      const data: DealCreate = {
        title: title.trim(),
        client_name: clientName.trim(),
        deal_status_id: initialStatus.id,
        company_id: lead.company_id,
        lead_id: lead.id,
        external_lead_id: lead.external_lead_id ?? undefined,
        client_email: lead.email ?? undefined,
        client_phone: lead.phone ?? undefined,
        contact_email: textOrUndefined(contactEmail),
        contact_phone: textOrUndefined(contactPhone),
        job_description: lead.message ?? undefined,
        url: lead.website_url ?? undefined,
        project_type_id: numberOrUndefined(projectTypeId),
        platform_id: numberOrUndefined(platformId),
        budget: textOrUndefined(budget),
        meeting_time: textOrUndefined(meetingTime),
        assigned_to: numberOrUndefined(assignedTo),
      }

      await createDeal(data)
      onSuccess()
    } catch (error: any) {
      const detail = error.response?.data?.detail
      setError(typeof detail === 'string' ? detail : 'Unable to create deal.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormModal
      icon={Handshake}
      title="Add Lead to Deal"
      subtitle="Lead information has been carried into this deal."
      size="lg"
      submitLabel="Create Deal"
      busyLabel="Creating..."
      busy={loading}
      submitDisabled={loadingOptions || !initialStatus}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <FormSection title="Deal">
        <FormGrid>
          <Field label="Title" required><input value={title} onChange={(event) => setTitle(event.target.value)} required className={inputClass} /></Field>
          <Field label="Client name" required><input value={clientName} onChange={(event) => setClientName(event.target.value)} required className={inputClass} /></Field>
        </FormGrid>

        <FormGrid>
          <Field label="Company"><input value={companyName} disabled className={inputClass} /></Field>
          <Field label="Assigned to"><select value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} disabled={loadingUsers} className={inputClass}><option value="">Unassigned</option>{users.map((user) => <option key={user.id} value={user.id}>{user.first_name} {user.last_name}</option>)}</select></Field>
        </FormGrid>

        <FormGrid>
          <Field label="Project type"><select value={projectTypeId} onChange={(event) => setProjectTypeId(event.target.value)} disabled={loadingOptions} className={inputClass}><option value="">Not specified</option>{projectTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
          <Field label="Platform"><select value={platformId} onChange={(event) => setPlatformId(event.target.value)} disabled={loadingOptions} className={inputClass}><option value="">Not specified</option>{platforms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        </FormGrid>

        <FormGrid>
          <Field label="Budget"><input value={budget} onChange={(event) => setBudget(event.target.value)} className={inputClass} /></Field>
          <Field label="Meeting time"><input value={meetingTime} onChange={(event) => setMeetingTime(event.target.value)} placeholder="e.g. 2026-08-27 10:30" className={inputClass} /></Field>
        </FormGrid>
      </FormSection>

      <FormSection title="Contact">
        <FormGrid>
          <Field label="Contact email"><input type="email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} className={inputClass} /></Field>
          <Field label="Contact phone"><input value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} className={inputClass} /></Field>
        </FormGrid>
      </FormSection>

      <FormSection title="From the lead" description="Copied from the lead as it is. These cannot be changed here.">
        <Field label="Client email"><input value={lead.email ?? ''} disabled className={inputClass} /></Field>
        <Field label="Job description"><textarea value={lead.message ?? ''} disabled rows={4} className={inputClass} /></Field>
        <Field label="Website URL"><input value={lead.website_url ?? ''} disabled className={inputClass} /></Field>
      </FormSection>
    </FormModal>
  )
}

export default DealFromLeadForm
