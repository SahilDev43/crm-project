import apiClient from './client'

// One shift: a person who gets a company's new website leads on one
// weekday between two times (business timezone).
export interface LeadAssignmentRule {
  id: number
  company_id: number
  company_name: string
  user_id: number
  user_name: string
  // ISO weekday: 1 = Monday ... 7 = Sunday
  day_of_week: number
  start_time: string
  end_time: string
  is_active: boolean
  // False when the person can no longer take this company's deals.
  user_eligible: boolean
}

export interface LeadAssignmentRuleCreate {
  company_id: number
  user_id: number
  days: number[]
  start_time: string
  end_time: string
}

export interface LeadAssignmentSetting {
  company_id: number
  company_name: string
  auto_create_deals: boolean
  default_assignee_id: number | null
  default_assignee_name: string | null
}

export const getLeadAssignmentRules = async (
  companyId?: number
): Promise<LeadAssignmentRule[]> => {
  const response = await apiClient.get<LeadAssignmentRule[]>(
    '/lead-assignments',
    { params: { company_id: companyId } }
  )

  return response.data
}

export const createLeadAssignmentRules = async (
  data: LeadAssignmentRuleCreate
): Promise<LeadAssignmentRule[]> => {
  const response = await apiClient.post<LeadAssignmentRule[]>(
    '/lead-assignments',
    data
  )

  return response.data
}

export const updateLeadAssignmentRule = async (
  ruleId: number,
  data: Partial<Pick<LeadAssignmentRule, 'user_id' | 'day_of_week' | 'start_time' | 'end_time' | 'is_active'>>
): Promise<LeadAssignmentRule> => {
  const response = await apiClient.patch<LeadAssignmentRule>(
    `/lead-assignments/${ruleId}`,
    data
  )

  return response.data
}

export const deleteLeadAssignmentRule = async (
  ruleId: number
): Promise<void> => {
  await apiClient.delete(`/lead-assignments/${ruleId}`)
}

export const getLeadAssignmentSettings = async (): Promise<LeadAssignmentSetting[]> => {
  const response = await apiClient.get<LeadAssignmentSetting[]>(
    '/lead-assignments/settings'
  )

  return response.data
}

export const updateLeadAssignmentSetting = async (
  companyId: number,
  data: { auto_create_deals: boolean, default_assignee_id: number | null }
): Promise<LeadAssignmentSetting> => {
  const response = await apiClient.put<LeadAssignmentSetting>(
    `/lead-assignments/settings/${companyId}`,
    data
  )

  return response.data
}
