import apiClient from './client'

export type FormFieldType = 'text' | 'email' | 'tel' | 'url' | 'textarea' | 'select'

export interface FormField {
  key: string
  label: string
  type: FormFieldType
  required: boolean
  placeholder?: string | null
  options: string[]
}

export interface LeadForm {
  id: number
  company_id: number
  company_name: string
  name: string
  public_key: string
  title: string | null
  description: string | null
  fields: FormField[]
  submit_label: string
  success_message: string
  redirect_url: string | null
  accent_color: string
  tag: string | null
  is_active: boolean
  lead_count: number
  last_lead_at: string | null
  created_at: string
}

export type LeadFormInput = Pick<
  LeadForm,
  'company_id' | 'name' | 'title' | 'description' | 'fields' | 'submit_label' |
  'success_message' | 'redirect_url' | 'accent_color' | 'tag' | 'is_active'
>

export const getForms = async (): Promise<LeadForm[]> =>
  (await apiClient.get<LeadForm[]>('/forms')).data

export const createForm = async (data: LeadFormInput): Promise<LeadForm> =>
  (await apiClient.post<LeadForm>('/forms', data)).data

export const updateForm = async (
  formId: number,
  data: Partial<LeadFormInput>
): Promise<LeadForm> =>
  (await apiClient.patch<LeadForm>(`/forms/${formId}`, data)).data

export const deleteForm = async (formId: number): Promise<void> => {
  await apiClient.delete(`/forms/${formId}`)
}

// Public addresses of a form: what a website loads and the shareable page.
export const formPublicUrl = (publicKey: string, part: 'embed.js' | 'page'): string => {
  const base = String(apiClient.defaults.baseURL ?? '').replace(/\/$/, '')

  return `${base}/public/forms/${publicKey}/${part}`
}

export const formSnippet = (publicKey: string): string =>
  `<div data-crm-form="${publicKey}"></div>\n<script src="${formPublicUrl(publicKey, 'embed.js')}" async></script>`
