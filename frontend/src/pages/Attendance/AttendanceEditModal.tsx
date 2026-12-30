import { useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarCheck } from 'lucide-react'

import { Field, FormContext, FormGrid, FormModal, inputClass } from '../../components/ui/FormModal'

import { updateAttendance } from '../../api/attendance'
import { getApiErrorMessage } from '../../api/errors'
import type { Attendance } from '../../types/attendance'

import { formatDate } from './attendanceFormat'

interface AttendanceEditModalProps {
    attendance: Attendance
    onClose: () => void
    onSuccess: () => void | Promise<void>
}

function AttendanceEditModal({
    attendance,
    onClose,
    onSuccess,
}: AttendanceEditModalProps) {
    const [remarks, setRemarks] = useState(
        attendance.remarks ?? ''
    )
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const userName = attendance.user
        ? `${attendance.user.first_name} ${attendance.user.last_name}`.trim()
        : 'Unknown user'

    const handleSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault()
        setError('')

        try {
            setLoading(true)

            await updateAttendance(attendance.id, {
                remarks: remarks.trim() ? remarks.trim() : null,
            })

            await onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to update attendance.'
                )
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormModal
            icon={CalendarCheck}
            title="Edit Attendance"
            subtitle={
                <>
                    {userName} ·{' '}
                    {formatDate(attendance.attendance_date)}
                </>
            }
            submitLabel="Save Changes"
            busyLabel="Saving..."
            busy={loading}
            error={error}
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            <FormGrid>
                <FormContext label="User">
                    {userName}

                    {attendance.user?.email && (
                        <p className="mt-0.5 truncate text-xs font-normal text-slate-500">
                            {attendance.user.email}
                        </p>
                    )}
                </FormContext>

                <FormContext label="Attendance date">
                    {formatDate(attendance.attendance_date)}
                </FormContext>
            </FormGrid>

            <Field
                label="Remarks"
                hint="Attendance status (Absent / Half Day / Short Leave / Full Day) is derived automatically from hours worked. Punch-in and punch-out times come from sessions and cannot be edited here."
            >
                <textarea
                    rows={3}
                    value={remarks}
                    onChange={(event) =>
                        setRemarks(event.target.value)
                    }
                    disabled={loading}
                    className={`${inputClass} resize-none`}
                />
            </Field>
        </FormModal>
    )
}

export default AttendanceEditModal
