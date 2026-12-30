import { useEffect, useState } from 'react'
import {
    Building2,
    Hash,
    Image as ImageIcon,
    KeyRound,
    Loader2,
    MapPin,
    Receipt,
    ShieldOff,
    Trash2,
    Upload,
} from 'lucide-react'

import { getCompany, uploadCompanyLogo, removeCompanyLogo } from '../../api/companies'
import { getAssetUrl } from '../../api/client'
import type { Company } from '../../types/company'
import { getCompanyApiKeys, deleteCompanyApiKey } from '../../api/companies'
import type { CompanyApiKey } from '../../types/company'

import CompanyApiKeyForm from './CompanyApiKeyForm'
import ApiKeyCreatedModal from './ApiKeyCreatedModal'
import Avatar from '../../components/ui/Avatar'
import {
    DetailChip,
    DetailGrid,
    DetailIcon,
    DetailModal,
    DetailRows,
    DetailSection,
    DetailTile,
} from '../../components/ui/DetailModal'
import StatusPill from '../../components/ui/StatusPill'
import { formatDate, formatDateTime } from '../../lib/format'

interface CompanyViewProps {
    companyId: number
    onClose: () => void
}

function CompanyView({
    companyId,
    onClose,
}: CompanyViewProps) {
    const [company, setCompany] = useState<Company | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [uploadingLogo, setUploadingLogo] = useState(false)
    const [removingLogo, setRemovingLogo] = useState(false)
    const [logoError, setLogoError] = useState('')
    const [apiKeys, setApiKeys] = useState<CompanyApiKey[]>([])
    const [loadingApiKeys, setLoadingApiKeys] = useState(false)
    const [apiKeyError, setApiKeyError] = useState('')
    const [showApiKeyForm, setShowApiKeyForm] = useState(false)
    const [createdApiKey, setCreatedApiKey] = useState<string | null>(null)
    const [keyToRevoke, setKeyToRevoke] = useState<CompanyApiKey | null>(null)
    const [revoking, setRevoking] = useState(false)

    useEffect(() => {
        const loadCompany = async () => {
            try {
                setLoading(true)
                setError('')

                const data = await getCompany(companyId)

                setCompany(data)
            } catch (error: any) {
                if (error.response?.data?.detail) {
                    setError(error.response.data.detail)
                } else {
                    setError('Unable to load company.')
                }
            } finally {
                setLoading(false)
            }
        }

        loadCompany()
        loadApiKeys()
    }, [companyId])

    const handleLogoUpload = async (
        event: React.ChangeEvent<HTMLInputElement>
    ) => {
        const file = event.target.files?.[0]

        if (!file) {
            return
        }

        setLogoError('')

        try {
            setUploadingLogo(true)

            const updatedCompany =
                await uploadCompanyLogo(
                    companyId,
                    file
                )

            setCompany(updatedCompany)
        } catch (error: any) {
            if (error.response?.data?.detail) {
                setLogoError(
                    error.response.data.detail
                )
            } else {
                setLogoError(
                    'Unable to upload company logo.'
                )
            }
        } finally {
            setUploadingLogo(false)

            event.target.value = ''
        }
    }

    const handleLogoRemove = async () => {
        if (!company?.logo) {
            return
        }

        try {
            setRemovingLogo(true)
            setLogoError('')

            const updatedCompany =
                await removeCompanyLogo(companyId)

            setCompany(updatedCompany)
        } catch (error: any) {
            if (error.response?.data?.detail) {
                setLogoError(
                    error.response.data.detail
                )
            } else {
                setLogoError(
                    'Unable to remove company logo.'
                )
            }
        } finally {
            setRemovingLogo(false)
        }
    }

    const loadApiKeys = async () => {
        try {
            setLoadingApiKeys(true)
            setApiKeyError('')

            const data = await getCompanyApiKeys(companyId)

            setApiKeys(data)
        } catch {
            setApiKeyError('Unable to load API keys.')
        } finally {
            setLoadingApiKeys(false)
        }
    }

    const handleRevokeApiKey = async () => {
        if (!keyToRevoke) {
            return
        }

        try {
            setRevoking(true)
            setApiKeyError('')

            await deleteCompanyApiKey(
                companyId,
                keyToRevoke.id
            )

            setKeyToRevoke(null)

            await loadApiKeys()
        } catch {
            setApiKeyError('Unable to revoke API key.')
        } finally {
            setRevoking(false)
        }
    }

    // The shared modal closes on Escape. While one of the popups opened from
    // here is on top (create key, the one-time key display, revoke confirm),
    // Escape must not close this popup underneath it.
    const handleClose = () => {
        if (showApiKeyForm || createdApiKey || keyToRevoke) {
            return
        }

        onClose()
    }

    return (
        <>
            {loading || error || !company ? (
                <DetailModal
                    title="Company details"
                    media={<DetailIcon icon={Building2} />}
                    onClose={handleClose}
                >
                    {loading ? (
                        <div className="flex flex-col items-center gap-3 py-10 text-sm text-slate-500">
                            <Loader2 className="h-5 w-5 animate-spin text-red-600" />
                            Loading company...
                        </div>
                    ) : (
                        error && (
                            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                                {error}
                            </div>
                        )
                    )}
                </DetailModal>
            ) : (
                <DetailModal
                    title={company.name}
                    subtitle={
                        [company.state, `Added ${formatDate(company.created_at)}`]
                            .filter(Boolean)
                            .join(' · ')
                    }
                    media={
                        company.logo ? (
                            <img
                                src={getAssetUrl(company.logo)}
                                alt={company.name}
                                className="h-14 w-14 shrink-0 rounded-2xl border border-slate-200 bg-white object-cover"
                            />
                        ) : (
                            <Avatar name={company.name} size="lg" />
                        )
                    }
                    pills={
                        <>
                            <StatusPill
                                label={company.is_active ? 'Active' : 'Inactive'}
                                tone={company.is_active ? 'green' : 'slate'}
                            />
                            {company.gst_number && (
                                <DetailChip icon={Receipt}>GST {company.gst_number}</DetailChip>
                            )}
                        </>
                    }
                    footerNote={`Company #${company.id}`}
                    onClose={handleClose}
                >
                    {(company.gst_number || company.state || company.state_code || company.company_address) && (
                        <DetailSection title="Tax and address">
                            <DetailGrid>
                                <DetailTile icon={Receipt} label="GST number" value={company.gst_number} />
                                <DetailTile icon={MapPin} label="State" value={company.state} />
                                <DetailTile icon={Hash} label="State code" value={company.state_code} />
                                <DetailTile icon={Building2} label="Address" value={company.company_address} />
                            </DetailGrid>
                        </DetailSection>
                    )}

                    <DetailSection title="Logo">
                        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4">

                            {company.logo ? (
                                <img
                                    src={getAssetUrl(company.logo)}
                                    alt={company.name}
                                    className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                                />
                            ) : (
                                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-300 text-slate-300">
                                    <ImageIcon size={22} />
                                </span>
                            )}

                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-slate-900">
                                    {company.logo ? 'Company logo' : 'No logo yet'}
                                </p>

                                <p className="text-xs text-slate-500">
                                    Shown beside the company name across the CRM.
                                </p>

                                {logoError && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {logoError}
                                    </p>
                                )}
                            </div>

                            <div className="flex items-center gap-2">

                                <label
                                    className={`flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 ${uploadingLogo
                                        ? 'pointer-events-none opacity-50'
                                        : ''
                                        }`}
                                >
                                    {uploadingLogo ? (
                                        <Loader2 size={15} className="animate-spin" />
                                    ) : (
                                        <Upload size={15} />
                                    )}

                                    {uploadingLogo
                                        ? 'Uploading...'
                                        : company.logo
                                            ? 'Change Logo'
                                            : 'Upload Logo'}

                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleLogoUpload}
                                        disabled={uploadingLogo}
                                        className="hidden"
                                    />
                                </label>

                                {company.logo && (
                                    <button
                                        type="button"
                                        onClick={handleLogoRemove}
                                        disabled={removingLogo}
                                        className="flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {removingLogo ? (
                                            <Loader2 size={15} className="animate-spin" />
                                        ) : (
                                            <Trash2 size={15} />
                                        )}

                                        {removingLogo
                                            ? 'Removing...'
                                            : 'Remove'}
                                    </button>
                                )}

                            </div>

                        </div>
                    </DetailSection>

                    <DetailSection title="API keys">

                        <div className="mb-3 flex items-center justify-between gap-3">

                            <p className="text-xs text-slate-500">
                                Manage API keys used to access this company.
                            </p>

                            <button
                                type="button"
                                onClick={() => setShowApiKeyForm(true)}
                                className="shrink-0 rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-red-700"
                            >
                                + Create API Key
                            </button>

                        </div>

                        {apiKeyError && (
                            <div className="mb-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                                {apiKeyError}
                            </div>
                        )}

                        {loadingApiKeys ? (
                            <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-center text-sm text-slate-500">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Loading API keys...
                            </div>
                        ) : apiKeys.length === 0 ? (
                            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                                <KeyRound className="h-5 w-5 text-slate-300" />
                                No API keys found.
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">

                                {apiKeys.map((key) => (

                                    <div
                                        key={key.id}
                                        className={`flex items-center gap-3 px-4 py-3 transition-opacity ${key.is_active ? '' : 'opacity-60'
                                            }`}
                                    >

                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                                            <KeyRound size={15} />
                                        </span>

                                        <div className="min-w-0 flex-1">

                                            <p className="truncate text-sm font-medium text-slate-900">
                                                {key.name}
                                            </p>

                                            <p className="mt-0.5 text-xs text-slate-500">
                                                <span className="font-mono">{key.key_prefix}••••••••</span>
                                                {' · '}
                                                <span title={formatDateTime(key.created_at)}>
                                                    Created {formatDate(key.created_at)}
                                                </span>
                                            </p>

                                        </div>

                                        <StatusPill
                                            label={key.is_active ? 'Active' : 'Revoked'}
                                            tone={key.is_active ? 'green' : 'slate'}
                                        />

                                        {key.is_active && (
                                            <button
                                                type="button"
                                                onClick={() => setKeyToRevoke(key)}
                                                className="rounded-lg px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                                            >
                                                Revoke
                                            </button>
                                        )}

                                    </div>

                                ))}

                            </div>
                        )}

                    </DetailSection>

                    <DetailSection title="Record">
                        <DetailRows
                            rows={[
                                ['Company ID', `#${company.id}`],
                                ['Created', formatDateTime(company.created_at)],
                                ['Last updated', formatDateTime(company.updated_at)],
                            ]}
                        />
                    </DetailSection>
                </DetailModal>
            )}

            {showApiKeyForm && (
                <CompanyApiKeyForm
                    companyId={companyId}
                    onClose={() => setShowApiKeyForm(false)}
                    onSuccess={(apiKey) => {
                        setShowApiKeyForm(false)
                        setCreatedApiKey(apiKey)
                        loadApiKeys()
                    }}
                />
            )}

            {createdApiKey && (
                <ApiKeyCreatedModal
                    apiKey={createdApiKey}
                    onClose={() => setCreatedApiKey(null)}
                />
            )}

            {keyToRevoke && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !revoking) {
                            setKeyToRevoke(null)
                        }
                    }}
                >
                    <div className="w-full max-w-md rounded-xl bg-white shadow-xl">

                        <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-4">

                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-red-50 text-red-600">
                                <ShieldOff size={18} />
                            </div>

                            <h2 className="text-lg font-semibold text-slate-900">
                                Revoke API Key
                            </h2>

                        </div>

                        <div className="px-6 py-6">
                            <p className="text-sm leading-6 text-slate-600">
                                Are you sure you want to revoke
                                {' '}
                                <span className="font-semibold text-slate-900">
                                    {keyToRevoke.name}
                                </span>
                                ? Any requests using this key will stop working immediately.
                            </p>
                        </div>

                        <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">

                            <button
                                type="button"
                                disabled={revoking}
                                onClick={() => setKeyToRevoke(null)}
                                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                disabled={revoking}
                                onClick={handleRevokeApiKey}
                                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {revoking && (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                )}
                                {revoking ? 'Revoking...' : 'Revoke Key'}
                            </button>

                        </div>

                    </div>
                </div>
            )}
        </>
    )
}

export default CompanyView
