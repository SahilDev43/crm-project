import apiClient from './client'

export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export interface LeaveRequest {
  id: number
  user_id: number
  user_name: string
  leave_type: string
  start_date: string
  end_date: string
  half_day: boolean
  days: string
  reason: string | null
  status: LeaveStatus
  reviewed_by: number | null
  reviewer_name: string | null
  reviewed_at: string | null
  review_note: string | null
  created_at: string
}

export interface LeaveCreate {
  leave_type: string
  start_date: string
  end_date: string
  half_day: boolean
  reason: string | null
}

export const getMyLeaves = async (): Promise<LeaveRequest[]> =>
  (await apiClient.get<LeaveRequest[]>('/leaves/mine')).data

export const getAllLeaves = async (status?: LeaveStatus): Promise<LeaveRequest[]> =>
  (await apiClient.get<LeaveRequest[]>('/leaves', { params: { status } })).data

export const applyForLeave = async (data: LeaveCreate): Promise<LeaveRequest> =>
  (await apiClient.post<LeaveRequest>('/leaves', data)).data

export const cancelLeave = async (leaveId: number): Promise<LeaveRequest> =>
  (await apiClient.post<LeaveRequest>(`/leaves/${leaveId}/cancel`)).data

export const reviewLeave = async (
  leaveId: number,
  status: 'approved' | 'rejected',
  note: string | null
): Promise<LeaveRequest> =>
  (await apiClient.post<LeaveRequest>(`/leaves/${leaveId}/review`, { status, note })).data
