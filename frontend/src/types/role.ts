export interface Role {
    id: number
    name: string
    description: string | null
}

export interface RoleCreate {
    name: string
    description: string | null
}

export interface RoleUpdate {
    name?: string | null
    description?: string | null
}
// What a role may see of one company's sales data.
export interface RoleCompanyAccess {
    company_id: number
    company_name: string
    can_view_leads: boolean
    // 0 = no deals, 1 = only the deals assigned to the user, 2 = every deal
    deals_access: number
    can_view_queue: boolean
}
