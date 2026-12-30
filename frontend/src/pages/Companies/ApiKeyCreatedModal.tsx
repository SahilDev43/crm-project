import { useState } from "react"
import { AlertTriangle, Check, CheckCircle2, Copy, X } from "lucide-react"

interface ApiKeyCreatedModalProps {
    apiKey: string
    onClose: () => void
}

function ApiKeyCreatedModal({
    apiKey,
    onClose
}: ApiKeyCreatedModalProps) {
    const [copied, setCopied] = useState(false)
    const [copyError, setCopyError] = useState(false)

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(apiKey)

            setCopyError(false)
            setCopied(true)

            setTimeout(() => {
                setCopied(false)
            }, 2000)
        } catch {
            setCopyError(true)
        }
    }

    // Same look as ConfirmModal, built by hand because it has one button
    // and a copy field. It closes only with the X or Done button.
    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">

            <div
                role="alertdialog"
                aria-modal="true"
                aria-label="API key created"
                className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
            >

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                    <X size={18} />
                </button>

                <div className="text-center">

                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-100">
                        <CheckCircle2 size={22} />
                    </span>

                    <h2 className="mt-5 text-lg font-semibold tracking-tight text-slate-900">
                        API key created
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-slate-600">
                        Copy the key below and store it somewhere safe.
                    </p>

                </div>

                <div className="mt-5">

                    <label
                        htmlFor="created-api-key"
                        className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                        API key
                    </label>

                    <div className="flex gap-2">

                        <input
                            id="created-api-key"
                            type="text"
                            value={apiKey}
                            readOnly
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-sm text-slate-700 outline-none"
                        />

                        <button
                            type="button"
                            onClick={handleCopy}
                            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                        >
                            {copied ? (
                                <Check size={16} className="text-emerald-400" />
                            ) : (
                                <Copy size={16} />
                            )}

                            {copied
                                ? 'Copied'
                                : 'Copy'}
                        </button>

                    </div>

                    {copyError && (
                        <p className="mt-1.5 text-xs text-red-600">
                            Unable to copy automatically. Please select and copy the key manually.
                        </p>
                    )}

                </div>

                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />

                    <div className="min-w-0">
                        <strong className="font-semibold">Save this API key now.</strong>
                        {' '}
                        You may not be able to view the full key again.
                    </div>
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                    Done
                </button>

            </div>

        </div>
    )
}

export default ApiKeyCreatedModal
