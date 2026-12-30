import { useEffect, useState } from 'react'
import { ClipboardList, Code2, Pencil, Plus, Trash2 } from 'lucide-react'

import ConfirmModal from '../../components/ui/ConfirmModal'
import EmptyState from '../../components/ui/EmptyState'
import StatusPill from '../../components/ui/StatusPill'

import { useAuth } from '../../auth/AuthContext'
import { getCompanies } from '../../api/companies'
import { deleteForm, getForms, updateForm, type LeadForm } from '../../api/forms'

import FormBuilder from './FormBuilder'
import FormEmbed from './FormEmbed'

const timeAgo = (value: string | null) => {
  if (!value) return 'No leads yet'

  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000)

  if (minutes < 1) return 'Last lead just now'
  if (minutes < 60) return `Last lead ${minutes} min ago`
  if (minutes < 1440) return `Last lead ${Math.floor(minutes / 60)} h ago`

  return `Last lead ${new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`
}

function Forms() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission('forms.manage')

  const [forms, setForms] = useState<LeadForm[]>([])
  const [companies, setCompanies] = useState<{ id: number, name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState<LeadForm | 'new' | null>(null)
  const [embedding, setEmbedding] = useState<LeadForm | null>(null)
  const [toDelete, setToDelete] = useState<LeadForm | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError('')

        const [formData, companyData] = await Promise.allSettled([
          getForms(),
          getCompanies({ page_size: 100 }),
        ])

        if (formData.status === 'rejected') throw formData.reason

        setForms(formData.value)

        if (companyData.status === 'fulfilled') {
          setCompanies(companyData.value.items.filter((company) => company.is_active))
        }
      } catch (error: any) {
        setError(error.response?.data?.detail || 'Unable to load forms.')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [])

  const toggle = async (form: LeadForm) => {
    try {
      setBusyId(form.id)
      setError('')

      const saved = await updateForm(form.id, { is_active: !form.is_active })

      setForms((previous) => previous.map((item) => item.id === saved.id ? saved : item))
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to update the form.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async () => {
    if (!toDelete) return

    try {
      setDeleting(true)
      setError('')

      await deleteForm(toDelete.id)

      setForms((previous) => previous.filter((item) => item.id !== toDelete.id))
      setToDelete(null)
      setMessage('Form deleted.')
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to delete the form.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="p-6">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Forms</h1>
          <p className="mt-1 text-sm text-slate-500">
            Build a form here, paste one snippet into your website, and leads arrive in the CRM.
          </p>
        </div>

        {canManage && companies.length > 0 && (
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700"
          >
            <Plus size={17} />
            New Form
          </button>
        )}
      </div>

      {error && !toDelete && (
        <div className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {message && !error && (
        <div className="mt-5 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
      )}

      {loading ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading forms...</div>
      ) : forms.length === 0 ? (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <EmptyState
            icon={ClipboardList}
            title="No forms yet"
            hint="Create your first form and add it to your website without writing code."
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {forms.map((form) => (
            <div key={form.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-slate-900">{form.name}</h2>
                  <p className="mt-0.5 truncate text-sm text-slate-500">{form.company_name}</p>
                </div>

                <StatusPill label={form.is_active ? 'Live' : 'Paused'} tone={form.is_active ? 'green' : 'slate'} />
              </div>

              <div className="mt-4 flex items-end gap-6">
                <div>
                  <p className="text-2xl font-semibold tracking-tight text-slate-900">{form.lead_count}</p>
                  <p className="text-xs text-slate-500">{form.lead_count === 1 ? 'lead' : 'leads'}</p>
                </div>

                <div>
                  <p className="text-2xl font-semibold tracking-tight text-slate-900">{form.fields.length}</p>
                  <p className="text-xs text-slate-500">fields</p>
                </div>

                <p className="ml-auto text-right text-xs text-slate-500">{timeAgo(form.last_lead_at)}</p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEmbedding(form)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  <Code2 size={15} />
                  Add to website
                </button>

                {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggle(form)}
                      disabled={busyId === form.id}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {form.is_active ? 'Pause' : 'Turn on'}
                    </button>

                    <button type="button" onClick={() => setEditing(form)} title="Edit" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                      <Pencil size={16} />
                    </button>

                    <button type="button" onClick={() => setToDelete(form)} title="Delete" className="rounded-lg p-2 text-red-500 hover:bg-red-50">
                      <Trash2 size={16} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <FormBuilder
          form={editing === 'new' ? undefined : editing}
          companies={companies}
          onClose={() => setEditing(null)}
          onSuccess={(saved, created) => {
            setForms((previous) =>
              created ? [saved, ...previous] : previous.map((item) => item.id === saved.id ? saved : item)
            )
            setEditing(null)
            setMessage(created ? 'Form created.' : 'Form saved.')
            // A new form goes straight to its snippet.
            if (created) setEmbedding(saved)
          }}
        />
      )}

      {embedding && <FormEmbed form={embedding} onClose={() => setEmbedding(null)} />}

      {toDelete && (
        <ConfirmModal
          title="Delete form?"
          confirmLabel="Delete Form"
          busyLabel="Deleting..."
          busy={deleting}
          error={error}
          onConfirm={handleDelete}
          onClose={() => { setToDelete(null); setError('') }}
        >
          <strong>{toDelete.name}</strong> will stop working on every website that uses it.
          The {toDelete.lead_count} {toDelete.lead_count === 1 ? 'lead' : 'leads'} it collected stay in the CRM.
        </ConfirmModal>
      )}

    </div>
  )
}

export default Forms
