import { useState } from 'react'
import { Check, Code2, Copy, ExternalLink, X } from 'lucide-react'

import { buttonSecondary } from '../../components/ui/FormModal'
import { formPublicUrl, formSnippet, type LeadForm } from '../../api/forms'

function CopyBlock({ label, value, hint }: { label: string, value: string, hint: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard can be blocked; the text stays selectable.
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-900">{label}</p>

        <button type="button" onClick={copy} className={`${buttonSecondary} px-3 py-1.5 text-xs`}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <p className="mt-0.5 text-xs text-slate-500">{hint}</p>

      <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{value}</pre>
    </div>
  )
}

function FormEmbed({ form, onClose }: { form: LeadForm, onClose: () => void }) {
  const pageUrl = formPublicUrl(form.public_key, 'page')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

        <div className="relative flex items-start gap-4 bg-slate-50 px-6 py-5 pr-14">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Code2 size={20} />
          </span>

          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Add to your website</h2>
            <p className="mt-0.5 text-sm text-slate-500">{form.name} · {form.company_name}</p>
          </div>

          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-6 overflow-y-auto border-t border-slate-200 px-6 py-5 lg:grid-cols-2">
          <div className="space-y-6">
            {!form.is_active && (
              <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
                This form is paused, so it does not show on websites. Turn it on to use it.
              </div>
            )}

            <CopyBlock
              label="1. Paste this where the form should appear"
              hint="Works on any website: WordPress (Custom HTML block), Shopify, Webflow or plain HTML."
              value={formSnippet(form.public_key)}
            />

            <CopyBlock
              label="Or share it as a link"
              hint="A page with only this form, for emails, ads or social posts."
              value={pageUrl}
            />

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-600">
              You paste the snippet once. When you change fields, texts or colours here, the website picks them up by itself within a minute.
            </div>
          </div>

          <div className="flex min-h-[28rem] flex-col">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-900">Preview</p>

              <a href={pageUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900">
                Open in new tab <ExternalLink size={13} />
              </a>
            </div>

            {form.is_active ? (
              <iframe
                key={form.public_key}
                src={pageUrl}
                title="Form preview"
                className="mt-2 min-h-0 flex-1 rounded-xl border border-slate-200 bg-slate-50"
              />
            ) : (
              <div className="mt-2 flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500">
                Preview is available while the form is on.
              </div>
            )}

            <p className="mt-2 text-xs text-slate-500">The preview is live: submitting it creates a real lead.</p>
          </div>
        </div>

      </div>
    </div>
  )
}

export default FormEmbed
