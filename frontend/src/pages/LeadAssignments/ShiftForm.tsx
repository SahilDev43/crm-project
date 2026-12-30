import React, { useEffect, useState } from 'react'
import { CalendarClock } from 'lucide-react'

import { Field, FormGrid, FormModal, inputClass } from '../../components/ui/FormModal'

import { getAssignableUsers, type DealAssignableUser } from '../../api/deals'
import { createLeadAssignmentRules, type LeadAssignmentSetting } from '../../api/leadAssignments'

import { DAY_NAMES } from './days'


interface ShiftFormProps {
  companies: LeadAssignmentSetting[]
  initialCompanyId?: number
  onClose: () => void
  onSuccess: (message: string) => void
}

function ShiftForm({ companies, initialCompanyId, onClose, onSuccess }: ShiftFormProps) {
  const [companyId, setCompanyId] = useState(String(initialCompanyId ?? companies[0]?.company_id ?? ''))
  const [userId, setUserId] = useState('')
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('18:00')
  const [people, setPeople] = useState<DealAssignableUser[]>([])
  const [loadingPeople, setLoadingPeople] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Only people whose role works on the company's deals can take a shift.
  useEffect(() => {
    if (!companyId) return

    let cancelled = false

    const load = async () => {
      try {
        setLoadingPeople(true)
        const data = await getAssignableUsers(Number(companyId))
        if (!cancelled) setPeople(data)
      } catch {
        if (!cancelled) setPeople([])
      } finally {
        if (!cancelled) setLoadingPeople(false)
      }
    }

    load()

    return () => { cancelled = true }
  }, [companyId])

  const toggleDay = (day: number) => {
    setDays((previous) =>
      previous.includes(day)
        ? previous.filter((item) => item !== day)
        : [...previous, day].sort()
    )
  }

  const overnight = startTime && endTime && endTime < startTime

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!companyId || !userId) { setError('Choose a company and a person.'); return }
    if (days.length === 0) { setError('Choose at least one day.'); return }
    if (startTime === endTime) { setError('Start time and end time cannot be the same.'); return }

    try {
      setSaving(true)

      const created = await createLeadAssignmentRules({
        company_id: Number(companyId),
        user_id: Number(userId),
        days,
        start_time: startTime,
        end_time: endTime,
      })

      onSuccess(created.length === 1 ? 'Shift added.' : `${created.length} shifts added.`)
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to add the shift.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal
      icon={CalendarClock}
      title="Add Shift"
      subtitle="New website leads arriving in this window go to this person."
      submitLabel="Add Shift"
      busyLabel="Adding..."
      busy={saving}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <FormGrid>
        <Field label="Company" required>
          <select value={companyId} onChange={(event) => { setCompanyId(event.target.value); setUserId('') }} required className={inputClass}>
            {companies.map((company) => <option key={company.company_id} value={company.company_id}>{company.company_name}</option>)}
          </select>
        </Field>

        <Field
          label="Person"
          required
          hint={!loadingPeople && people.length === 0 ? "Nobody's role has access to this company's deals yet." : undefined}
        >
          <select value={userId} onChange={(event) => setUserId(event.target.value)} required disabled={loadingPeople} className={inputClass}>
            <option value="">{loadingPeople ? 'Loading...' : 'Select a person'}</option>
            {people.map((person) => <option key={person.id} value={person.id}>{person.first_name} {person.last_name}</option>)}
          </select>
        </Field>
      </FormGrid>

      <Field label="Days" required>
        <div className="flex flex-wrap gap-2">
          {DAY_NAMES.map((name, index) => {
            const day = index + 1
            const selected = days.includes(day)

            return (
              <button
                key={day}
                type="button"
                onClick={() => toggleDay(day)}
                aria-pressed={selected}
                className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                  selected
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {name.slice(0, 3)}
              </button>
            )
          })}
        </div>
      </Field>

      <FormGrid>
        <Field label="From" required>
          <input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} required className={inputClass} />
        </Field>

        <Field
          label="Until"
          required
          hint={overnight ? 'Ends the next morning (overnight shift).' : 'India time (IST).'}
        >
          <input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} required className={inputClass} />
        </Field>
      </FormGrid>
    </FormModal>
  )
}

export default ShiftForm
