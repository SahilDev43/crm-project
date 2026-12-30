import React, { useState } from 'react'
import { ArrowDown, ArrowUp, ClipboardList, Plus, Trash2 } from 'lucide-react'

import { Field, FormGrid, FormModal, FormSection, inputClass } from '../../components/ui/FormModal'

import { createForm, updateForm, type FormField, type LeadForm } from '../../api/forms'
import { DEFAULT_FIELDS, STANDARD_FIELDS, TYPE_LABELS, isStandardField } from './fieldCatalog'

interface FormBuilderProps {
  form?: LeadForm
  companies: { id: number, name: string }[]
  onClose: () => void
  onSuccess: (form: LeadForm, created: boolean) => void
}

function FormBuilder({ form, companies, onClose, onSuccess }: FormBuilderProps) {
  const [companyId, setCompanyId] = useState(String(form?.company_id ?? companies[0]?.id ?? ''))
  const [name, setName] = useState(form?.name ?? '')
  const [title, setTitle] = useState(form?.title ?? '')
  const [description, setDescription] = useState(form?.description ?? '')
  const [fields, setFields] = useState<FormField[]>(form?.fields ?? DEFAULT_FIELDS)
  const [submitLabel, setSubmitLabel] = useState(form?.submit_label ?? 'Submit')
  const [successMessage, setSuccessMessage] = useState(form?.success_message ?? 'Thank you! We will get back to you shortly.')
  const [redirectUrl, setRedirectUrl] = useState(form?.redirect_url ?? '')
  const [accentColor, setAccentColor] = useState(form?.accent_color ?? '#dc2626')
  const [tag, setTag] = useState(form?.tag ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const unused = STANDARD_FIELDS.filter((item) => !fields.some((field) => field.key === item.key))

  const patchField = (index: number, patch: Partial<FormField>) => {
    setFields((previous) => previous.map((field, i) => i === index ? { ...field, ...patch } : field))
  }

  const moveField = (index: number, step: number) => {
    setFields((previous) => {
      const next = [...previous]
      const target = index + step
      if (target < 0 || target >= next.length) return previous
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  const addCustom = (type: 'text' | 'select') => {
    setFields((previous) => [
      ...previous,
      {
        key: `custom_${Date.now().toString(36)}`,
        label: type === 'select' ? 'New dropdown' : 'New question',
        type,
        required: false,
        placeholder: '',
        options: type === 'select' ? ['Option 1', 'Option 2'] : [],
      },
    ])
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!companyId) { setError('Choose a company.'); return }
    if (fields.some((field) => !field.label.trim())) { setError('Every field needs a label.'); return }

    const body = {
      company_id: Number(companyId),
      name: name.trim(),
      title: title.trim() || null,
      description: description.trim() || null,
      fields: fields.map((field) => ({ ...field, label: field.label.trim() })),
      submit_label: submitLabel.trim() || 'Submit',
      success_message: successMessage.trim() || 'Thank you!',
      redirect_url: redirectUrl.trim() || null,
      accent_color: accentColor,
      tag: tag.trim() || null,
      is_active: form?.is_active ?? true,
    }

    try {
      setSaving(true)

      const saved = form ? await updateForm(form.id, body) : await createForm(body)

      onSuccess(saved, !form)
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to save the form.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal
      icon={ClipboardList}
      title={form ? 'Edit Form' : 'New Form'}
      subtitle={form ? 'Changes show up on your website by themselves.' : 'Build it here, then paste one snippet into your website.'}
      size="xl"
      submitLabel={form ? 'Save Changes' : 'Create Form'}
      busy={saving}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <FormGrid>
        <Field label="Form name" required hint="Only you see this. It is saved as the lead's source.">
          <input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={150} className={inputClass} placeholder="e.g. Contact page form" />
        </Field>

        <Field label="Company" required hint={form ? 'A form stays with its company.' : 'Leads from this form go to this company.'}>
          <select value={companyId} onChange={(event) => setCompanyId(event.target.value)} required disabled={Boolean(form)} className={inputClass}>
            {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </select>
        </Field>
      </FormGrid>

      <FormSection title="Fields" description="What visitors fill in. Ready-made fields go to their own column on the lead; your own questions are added to the lead's message.">
        <div className="space-y-2">
          {fields.map((field, index) => (
            <div key={field.key} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={field.label}
                  onChange={(event) => patchField(index, { label: event.target.value })}
                  aria-label="Field label"
                  maxLength={120}
                  className={`${inputClass} min-w-[10rem] flex-1 py-2`}
                />

                <span className="whitespace-nowrap rounded-md bg-white px-2 py-1 text-xs font-medium text-slate-500 ring-1 ring-slate-200">
                  {TYPE_LABELS[field.type] ?? field.type}
                  {!isStandardField(field.key) && ' · custom'}
                </span>

                <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={field.required}
                    onChange={(event) => patchField(index, { required: event.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-red-600"
                  />
                  Required
                </label>

                <div className="flex items-center">
                  <button type="button" onClick={() => moveField(index, -1)} disabled={index === 0} title="Move up" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30">
                    <ArrowUp size={15} />
                  </button>
                  <button type="button" onClick={() => moveField(index, 1)} disabled={index === fields.length - 1} title="Move down" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30">
                    <ArrowDown size={15} />
                  </button>
                  <button type="button" onClick={() => setFields((previous) => previous.filter((_, i) => i !== index))} disabled={fields.length === 1} title="Remove field" className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 disabled:opacity-30">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              {field.type === 'select' ? (
                <textarea
                  value={field.options.join('\n')}
                  onChange={(event) => patchField(index, { options: event.target.value.split('\n') })}
                  rows={3}
                  aria-label="Dropdown choices"
                  placeholder="One choice per line"
                  className={`${inputClass} mt-2 resize-y py-2`}
                />
              ) : (
                <input
                  value={field.placeholder ?? ''}
                  onChange={(event) => patchField(index, { placeholder: event.target.value })}
                  aria-label="Placeholder"
                  maxLength={150}
                  placeholder="Hint shown inside the empty field (optional)"
                  className={`${inputClass} mt-2 py-2`}
                />
              )}
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {unused.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFields((previous) => [...previous, { ...item, required: false }])}
              className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus size={13} /> {item.label}
            </button>
          ))}

          <button type="button" onClick={() => addCustom('text')} className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-400 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <Plus size={13} /> Your own question
          </button>

          <button type="button" onClick={() => addCustom('select')} className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-400 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <Plus size={13} /> Dropdown
          </button>
        </div>
      </FormSection>

      <FormSection title="Look and wording">
        <FormGrid>
          <Field label="Heading" hint="Shown above the fields. Leave empty for none.">
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} className={inputClass} placeholder="e.g. Talk to our team" />
          </Field>

          <Field label="Button text" required>
            <input value={submitLabel} onChange={(event) => setSubmitLabel(event.target.value)} required maxLength={80} className={inputClass} />
          </Field>
        </FormGrid>

        <Field label="Text under the heading">
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} maxLength={2000} className={`${inputClass} resize-none`} />
        </Field>

        <FormGrid>
          <Field label="Button colour">
            <div className="flex items-center gap-2">
              <input type="color" value={accentColor} onChange={(event) => setAccentColor(event.target.value)} aria-label="Button colour" className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300 bg-white p-1" />
              <span className="text-sm text-slate-500">{accentColor}</span>
            </div>
          </Field>

          <Field label="Tag" hint="Saved on every lead from this form.">
            <input value={tag} onChange={(event) => setTag(event.target.value)} maxLength={100} className={inputClass} placeholder="e.g. Pricing page" />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title="After submitting">
        <Field label="Thank-you message" required>
          <input value={successMessage} onChange={(event) => setSuccessMessage(event.target.value)} required maxLength={500} className={inputClass} />
        </Field>

        <Field label="Or send the visitor to a page" hint="Optional. A full link; when set, it is used instead of the message.">
          <input type="url" value={redirectUrl} onChange={(event) => setRedirectUrl(event.target.value)} maxLength={500} className={inputClass} placeholder="https://yourwebsite.com/thank-you" />
        </Field>
      </FormSection>
    </FormModal>
  )
}

export default FormBuilder
