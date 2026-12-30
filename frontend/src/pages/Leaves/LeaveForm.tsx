import React, { useState } from 'react'
import { CalendarPlus } from 'lucide-react'

import { Field, FormGrid, FormModal, inputClass } from '../../components/ui/FormModal'
import { applyForLeave } from '../../api/leaves'
import { LEAVE_TYPES } from './leaveDisplay'

function LeaveForm({ onClose, onSuccess }: { onClose: () => void, onSuccess: () => void }) {
  const [leaveType, setLeaveType] = useState('casual')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [halfDay, setHalfDay] = useState(false)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const singleDay = Boolean(startDate) && (!endDate || endDate === startDate)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    const lastDay = endDate || startDate

    if (lastDay < startDate) { setError('The last day cannot be before the first day.'); return }

    try {
      setSaving(true)

      await applyForLeave({
        leave_type: leaveType,
        start_date: startDate,
        end_date: lastDay,
        half_day: halfDay && singleDay,
        reason: reason.trim() || null,
      })

      onSuccess()
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to send the request.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal
      icon={CalendarPlus}
      title="Apply for Leave"
      subtitle="Your request goes to an approver."
      submitLabel="Send Request"
      busyLabel="Sending..."
      busy={saving}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <Field label="Type" required>
        <select value={leaveType} onChange={(event) => setLeaveType(event.target.value)} className={inputClass}>
          {LEAVE_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
        </select>
      </Field>

      <FormGrid>
        <Field label="First day" required>
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required className={inputClass} />
        </Field>

        <Field label="Last day" hint="Leave empty for a single day.">
          <input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} className={inputClass} />
        </Field>
      </FormGrid>

      <label className={`inline-flex items-center gap-2 text-sm ${singleDay ? 'cursor-pointer text-slate-700' : 'text-slate-400'}`}>
        <input
          type="checkbox"
          checked={halfDay && singleDay}
          disabled={!singleDay}
          onChange={(event) => setHalfDay(event.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-red-600"
        />
        Half day only
      </label>

      <Field label="Reason">
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={2000} className={`${inputClass} resize-none`} placeholder="Optional" />
      </Field>
    </FormModal>
  )
}

export default LeaveForm
