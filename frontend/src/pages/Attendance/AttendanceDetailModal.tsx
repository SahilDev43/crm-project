import { useEffect, useMemo, useState } from 'react'
import {
    Clock,
    Layers,
    Loader2,
    LogIn,
    LogOut,
    MessageSquareText,
    Timer,
} from 'lucide-react'

import { getAttendanceSessions } from '../../api/attendance'
import { getApiErrorMessage } from '../../api/errors'
import type {
    Attendance,
    AttendanceSession,
} from '../../types/attendance'

import {
    formatDate,
    formatDateTime,
    formatDuration,
    formatTime,
} from './attendanceFormat'
import { getWorkSummary } from './attendanceStatus'
import Avatar from '../../components/ui/Avatar'
import {
    DetailChip,
    DetailGrid,
    DetailModal,
    DetailSection,
    DetailText,
    DetailTile,
} from '../../components/ui/DetailModal'
import StatusPill from '../../components/ui/StatusPill'

interface AttendanceDetailModalProps {
    attendance: Attendance
    onClose: () => void
}

function AttendanceDetailModal({
    attendance,
    onClose,
}: AttendanceDetailModalProps) {
    const [sessions, setSessions] = useState<AttendanceSession[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        let active = true

        const load = async () => {
            try {
                setLoading(true)
                setError('')

                const data = await getAttendanceSessions(
                    attendance.id
                )

                if (active) {
                    setSessions(data)
                }
            } catch (err: unknown) {
                if (active) {
                    setError(
                        getApiErrorMessage(
                            err,
                            'Unable to load session details.'
                        )
                    )
                }
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }

        void load()

        return () => {
            active = false
        }
    }, [attendance.id])

    const userName = attendance.user
        ? `${attendance.user.first_name} ${attendance.user.last_name}`.trim()
        : 'Unknown user'

    const { firstPunchIn, lastPunchOut, hasOpenSession } = useMemo(() => {
        const open = sessions.some(
            (session) => session.punch_out_at === null
        )

        const sortedIn = [...sessions].sort((a, b) =>
            a.punch_in_at.localeCompare(b.punch_in_at)
        )

        const closedOuts = sessions
            .map((session) => session.punch_out_at)
            .filter((value): value is string => value !== null)
            .sort((a, b) => a.localeCompare(b))

        return {
            firstPunchIn: sortedIn[0]?.punch_in_at ?? null,
            lastPunchOut: open
                ? null
                : (closedOuts[closedOuts.length - 1] ?? null),
            hasOpenSession: open,
        }
    }, [sessions])

    // Prefer the session data once loaded; fall back to the list value.
    const sessionCount = loading
        ? attendance.session_count
        : sessions.length

    const summary = getWorkSummary(
        attendance.total_time,
        sessionCount,
        hasOpenSession
    )

    const isPresent = summary.key !== 'absent'

    return (
        <DetailModal
            title={userName}
            subtitle={
                attendance.user?.email
                    ? `${formatDate(attendance.attendance_date)} · ${attendance.user.email}`
                    : formatDate(attendance.attendance_date)
            }
            media={<Avatar name={userName} size="lg" />}
            pills={
                <>
                    <StatusPill
                        label={summary.label}
                        tone={summary.tone}
                    />

                    {summary.label !== (isPresent ? 'Present' : 'Absent') && (
                        <StatusPill
                            label={isPresent ? 'Present' : 'Absent'}
                            tone={isPresent ? 'green' : 'red'}
                        />
                    )}

                    <DetailChip icon={Clock}>
                        {summary.description}
                    </DetailChip>
                </>
            }
            footerNote={`Attendance #${attendance.id}`}
            onClose={onClose}
        >
            <DetailSection title="Day summary">
                <DetailGrid>
                    <DetailTile
                        icon={LogIn}
                        label="Punch In"
                        value={
                            firstPunchIn
                                ? formatTime(firstPunchIn)
                                : null
                        }
                        keepEmpty
                    />

                    <DetailTile
                        icon={LogOut}
                        label="Punch Out"
                        value={
                            hasOpenSession
                                ? 'Still active'
                                : lastPunchOut
                                  ? formatTime(lastPunchOut)
                                  : null
                        }
                        keepEmpty
                    />

                    <DetailTile
                        icon={Timer}
                        label="Time Spent"
                        value={formatDuration(
                            attendance.total_time
                        )}
                    />

                    <DetailTile
                        icon={Layers}
                        label="Sessions"
                        value={String(sessionCount)}
                    />
                </DetailGrid>
            </DetailSection>

            {attendance.remarks && (
                <DetailSection title="Remarks">
                    <DetailText icon={MessageSquareText}>
                        {attendance.remarks}
                    </DetailText>
                </DetailSection>
            )}

            <DetailSection title="Punch sessions">
                {loading ? (
                    <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                        <Loader2
                            size={16}
                            className="animate-spin"
                        />
                        Loading sessions...
                    </div>
                ) : error ? (
                    <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                        {error}
                    </div>
                ) : sessions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white py-6 text-center text-sm text-slate-500">
                        No punch sessions for this day.
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                        <table className="w-full text-left">
                            <thead>
                                <tr>
                                    <th>Punch In</th>
                                    <th>Punch Out</th>
                                    <th className="text-right">Duration</th>
                                    <th>Auto Closed</th>
                                </tr>
                            </thead>

                            <tbody>
                                {sessions.map((session) => (
                                    <tr key={session.id}>
                                        <td className="whitespace-nowrap">
                                            {formatDateTime(
                                                session.punch_in_at
                                            )}
                                        </td>

                                        <td className="whitespace-nowrap">
                                            {session.punch_out_at ? (
                                                formatDateTime(
                                                    session.punch_out_at
                                                )
                                            ) : (
                                                <StatusPill
                                                    label="Currently Active"
                                                    tone="green"
                                                />
                                            )}
                                        </td>

                                        <td className="whitespace-nowrap text-right font-semibold tabular-nums text-slate-900">
                                            {formatDuration(
                                                session.total_time
                                            )}
                                        </td>

                                        <td className="text-slate-600">
                                            {session.auto_closed
                                                ? 'Yes'
                                                : 'No'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </DetailSection>
        </DetailModal>
    )
}

export default AttendanceDetailModal
