import apiClient from './client'
import type { Role, RoleCompanyAccess, RoleCreate, RoleUpdate } from '../types/role'
import type { Permission } from '../types/permission'

export const getRoles = async (): Promise<Role[]> => {
  const response = await apiClient.get<Role[]>('/roles/')

  return response.data
}

export const getRole = async (roleId: number): Promise<Role> => {
  const response = await apiClient.get<Role>(
    `/roles/${roleId}`
  )

  return response.data
}

export const createRole = async (
  data: RoleCreate
): Promise<Role> => {
  const response = await apiClient.post<Role>(
    '/roles/',
    data
  )

  return response.data
}

export const updateRole = async (
  roleId: number,
  data: RoleUpdate
): Promise<Role> => {
  const response = await apiClient.patch<Role>(
    `/roles/${roleId}`,
    data
  )

  return response.data
}

export const deleteRole = async (
  roleId: number
): Promise<void> => {
  await apiClient.delete(`/roles/${roleId}`)
}

export const getRolePermissions = async (
  roleId: number
): Promise<Permission[]> => {
  const response = await apiClient.get<Permission[]>(
  `/roles/${roleId}/permissions`
  )

  return response.data
}

export const assignRolePermission = async (
  roleId: number,
  permissionId: number
): Promise<void> => {
  await apiClient.post(
    `/roles/${roleId}/permissions/${permissionId}`
  )
}

export const removeRolePermission = async (
  roleId: number,
  permissionId: number
): Promise<void> => {
  await apiClient.delete(
    `/roles/${roleId}/permissions/${permissionId}`
  )
}

export const getRoleCompanyAccess = async (
  roleId: number
): Promise<RoleCompanyAccess[]> => {
  const response = await apiClient.get<RoleCompanyAccess[]>(
    `/roles/${roleId}/company-access`
  )

  return response.data
}

export const setRoleCompanyAccess = async (
  roleId: number,
  items: RoleCompanyAccess[]
): Promise<RoleCompanyAccess[]> => {
  const response = await apiClient.put<RoleCompanyAccess[]>(
    `/roles/${roleId}/company-access`,
    { items }
  )

  return response.data
}

export interface RoleOverview {
  id: number
  name: string
  description: string | null
  user_count: number
  permission_ids: number[]
}

export interface RoleMember {
  id: number
  first_name: string
  last_name: string
  email: string
  is_active: boolean
}

// Every role with its member count and granted permission ids.
export const getRolesOverview = async (): Promise<RoleOverview[]> =>
  (await apiClient.get<RoleOverview[]>('/roles/overview')).data

export const getRoleMembers = async (roleId: number): Promise<RoleMember[]> =>
  (await apiClient.get<RoleMember[]>(`/roles/${roleId}/members`)).data

// What one member can do, and how that differs from their role.
export interface MemberPermissions {
  user_id: number
  role_id: number | null
  role_name: string | null
  role_permission_ids: number[]
  permission_ids: number[]
  added_ids: number[]
  removed_ids: number[]
}

export const getMemberPermissions = async (userId: number): Promise<MemberPermissions> =>
  (await apiClient.get<MemberPermissions>(`/users/${userId}/permissions`)).data

export const setMemberPermissions = async (
  userId: number,
  permissionIds: number[]
): Promise<MemberPermissions> =>
  (await apiClient.put<MemberPermissions>(`/users/${userId}/permissions`, { permission_ids: permissionIds })).data

export const resetMemberPermissions = async (userId: number): Promise<MemberPermissions> =>
  (await apiClient.delete<MemberPermissions>(`/users/${userId}/permissions`)).data
