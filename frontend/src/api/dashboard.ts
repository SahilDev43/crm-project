/**
 * Dashboard numbers.
 *
 * Every count on the dashboard comes from ONE request,
 * `GET /dashboard/summary`, which the API answers with a few grouped COUNT
 * queries.  All widgets share that single response (it is kept for a few
 * seconds), so opening the dashboard no longer fires one request per
 * status and per user.  A section is `null` when the logged-in user is not
 * allowed to see it.
 */

import apiClient from './client'
import { getAttendance, getAttendanceSessions } from './attendance'
import { getUsers } from './users'
import type { Attendance, AttendanceSession } from '../types/attendance'

export interface StatusCount {
    id: number
    name: string
    code: string
    count: number
}

export interface AssigneeDeals {
    user_id: number
    first_name: string
    last_name: string
    total: number
    /** Deal count per deal status id. */
    by_status: Record<string, number>
}

export interface DashboardSummary {
    leads: { total: number; by_status: StatusCount[] } | null
    deals: {
        total: number
        by_status: StatusCount[]
        mine_total: number
        mine_by_status: StatusCount[]
        by_assignee: AssigneeDeals[]
    } | null
    invoices: { total: number; by_status: Record<string, number> } | null
}

/** How long one summary answer is shared between widgets. */
const SUMMARY_TTL_MS = 10_000

let summaryCache: { at: number; promise: Promise<DashboardSummary> } | null =
    null
let userCountCache: { at: number; promise: Promise<number> } | null = null

export const getDashboardSummary = (): Promise<DashboardSummary> => {
    const now = Date.now()

    if (!summaryCache || now - summaryCache.at > SUMMARY_TTL_MS) {
        const promise = apiClient
            .get<DashboardSummary>('/dashboard/summary')
            .then((response) => response.data)
            .catch((error) => {
                summaryCache = null
                throw error
            })

        summaryCache = { at: now, promise }
    }

    return summaryCache.promise
}

export const resetDashboardCaches = (): void => {
    summaryCache = null
    userCountCache = null
}

export const countLeads = async (): Promise<number> =>
    (await getDashboardSummary()).leads?.total ?? 0

export const countUsers = (): Promise<number> => {
    const now = Date.now()

    if (!userCountCache || now - userCountCache.at > SUMMARY_TTL_MS) {
        const promise = getUsers({ page: 1, page_size: 1 })
            .then((data) => data.total)
            .catch((error) => {
                userCountCache = null
                throw error
            })

        userCountCache = { at: now, promise }
    }

    return userCountCache.promise
}

/** Invoices in one status, or all invoices when no status is given. */
export const countInvoices = async (status?: number): Promise<number> => {
    const invoices = (await getDashboardSummary()).invoices

    if (!invoices) {
        return 0
    }

    return status === undefined
        ? invoices.total
        : (invoices.by_status[String(status)] ?? 0)
}

const norm = (value: string): string =>
    value.toLowerCase().replace(/[^a-z]/g, '')

/** Find a status entry by a set of candidate codes/names (case-insensitive). */
export const findStatus = <T extends { code: string; name: string }>(
    statuses: T[],
    candidates: string[],
): T | undefined => {
    const wanted = candidates.map(norm)

    return statuses.find(
        (status) =>
            wanted.includes(norm(status.code)) ||
            wanted.includes(norm(status.name)),
    )
}

const WON = ['won', 'closedwon']
const LOST = ['lost', 'closedlost']

/** Total leads per lead status. */
export const getLeadStatusCounts = async (): Promise<{
    statuses: StatusCount[]
    total: number
}> => {
    const leads = (await getDashboardSummary()).leads

    return { statuses: leads?.by_status ?? [], total: leads?.total ?? 0 }
}

export interface DealTotals {
    total: number
    won: number
    lost: number
    active: number
}

/**
 * High-level deal counts.  "Active" is everything that is not in a Won or
 * Lost status.  `mine` limits the figures to deals assigned to the
 * logged-in user.
 */
export const getDealTotals = async (mine = false): Promise<DealTotals> => {
    const deals = (await getDashboardSummary()).deals
    const statuses = (mine ? deals?.mine_by_status : deals?.by_status) ?? []
    const total = (mine ? deals?.mine_total : deals?.total) ?? 0
    const won = findStatus(statuses, WON)?.count ?? 0
    const lost = findStatus(statuses, LOST)?.count ?? 0

    return { total, won, lost, active: Math.max(total - won - lost, 0) }
}

export interface DealDistribution {
    statuses: StatusCount[]
    total: number
    /** Kept for the widget: counts are exact, so never a sample. */
    sampled: boolean
}

/** Deals per status, biggest first (statuses without deals are left out). */
export const getDealDistribution = async (
    mine = false,
): Promise<DealDistribution> => {
    const deals = (await getDashboardSummary()).deals
    const statuses = (mine ? deals?.mine_by_status : deals?.by_status) ?? []

    return {
        statuses: statuses
            .filter((status) => status.count > 0)
            .sort((a, b) => b.count - a.count),
        total: (mine ? deals?.mine_total : deals?.total) ?? 0,
        sampled: false,
    }
}

export interface PerformerCount {
    id: number
    first_name: string
    last_name: string
    deals: number
    won: number
}

/** Deals and won deals for every person who has deals assigned. */
export const getDealsByAssignee = async (): Promise<PerformerCount[]> => {
    const deals = (await getDashboardSummary()).deals

    if (!deals) {
        return []
    }

    const wonStatus = findStatus(deals.by_status, WON)

    return deals.by_assignee.map((person) => ({
        id: person.user_id,
        first_name: person.first_name,
        last_name: person.last_name,
        deals: person.total,
        won: wonStatus ? (person.by_status[String(wonStatus.id)] ?? 0) : 0,
    }))
}

/**
 * Every attendance record for a given day.  The list endpoint is paginated,
 * so this walks the pages (bounded by headcount) with `attendance.manage`.
 */
export const getAttendanceForDate = async (
    isoDate: string,
): Promise<Attendance[]> => {
    const pageSize = 100
    const first = await getAttendance({
        attendance_date: isoDate,
        page: 1,
        page_size: pageSize,
    })

    const pages = first.total_pages || 1
    const rest = await Promise.all(
        Array.from({ length: Math.max(pages - 1, 0) }, (_, index) =>
            getAttendance({
                attendance_date: isoDate,
                page: index + 2,
                page_size: pageSize,
            }),
        ),
    )

    return [first, ...rest].flatMap((response) => response.items)
}

export const getSessionsForAttendance = async (
    attendanceId: number,
): Promise<AttendanceSession[]> => {
    try {
        return await getAttendanceSessions(attendanceId)
    } catch {
        return []
    }
}
