import type { FormField } from '../../api/forms'

// Ready-made fields. Each fills its own column on the lead.
export const STANDARD_FIELDS: FormField[] = [
  { key: 'first_name', label: 'Full name', type: 'text', required: true, placeholder: 'Your name', options: [] },
  { key: 'email', label: 'Email', type: 'email', required: true, placeholder: 'you@example.com', options: [] },
  { key: 'phone', label: 'Phone', type: 'tel', required: false, placeholder: '', options: [] },
  { key: 'client_company_name', label: 'Company name', type: 'text', required: false, placeholder: '', options: [] },
  { key: 'website_url', label: 'Website', type: 'text', required: false, placeholder: 'www.example.com', options: [] },
  { key: 'message', label: 'Message', type: 'textarea', required: false, placeholder: 'How can we help?', options: [] },
  { key: 'industry', label: 'Industry', type: 'text', required: false, placeholder: '', options: [] },
  { key: 'interested', label: 'Interested in', type: 'text', required: false, placeholder: '', options: [] },
  { key: 'city', label: 'City', type: 'text', required: false, placeholder: '', options: [] },
  { key: 'country', label: 'Country', type: 'text', required: false, placeholder: '', options: [] },
]

export const isStandardField = (key: string) =>
  STANDARD_FIELDS.some((field) => field.key === key)

export const DEFAULT_FIELDS: FormField[] = STANDARD_FIELDS.filter((field) =>
  ['first_name', 'email', 'phone', 'message'].includes(field.key)
)

export const TYPE_LABELS: Record<string, string> = {
  text: 'Short text',
  email: 'Email',
  tel: 'Phone',
  url: 'Link',
  textarea: 'Long text',
  select: 'Dropdown',
}
