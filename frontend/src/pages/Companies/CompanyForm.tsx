import { useEffect, useState } from 'react'
import { Building2, Trash2, Upload } from 'lucide-react'

import { Field, FormGrid, FormModal, FormSection, inputClass } from '../../components/ui/FormModal'

import {
  createCompany,
  removeCompanyLogo,
  uploadCompanyLogo,
  updateCompany,
} from '../../api/companies'
import { getApiErrorMessage } from '../../api/errors'
import { getAssetUrl } from '../../api/client'

import type {
  Company,
  CompanyCreate,
  CompanyUpdate,
} from '../../types/company'

interface CompanyFormProps {
  company?: Company | null
  onClose: () => void
  // `warning` is set when the company was saved but the logo was not.
  onSuccess: (warning?: string) => void
}

function CompanyForm({
  company,
  onClose,
  onSuccess,
}: CompanyFormProps) {
  const isEditMode = Boolean(company)

  const [name, setName] = useState('')
  const [companyAddress, setCompanyAddress] = useState('')
  const [gstNumber, setGstNumber] = useState('')
  const [state, setState] = useState('')
  const [stateCode, setStateCode] = useState('')

  const [isActive, setIsActive] = useState(true)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [removeExistingLogo, setRemoveExistingLogo] = useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (company) {
      setName(company.name)
      setCompanyAddress(
        company.company_address ?? ''
      )
      setGstNumber(
        company.gst_number ?? ''
      )
      setState(company.state ?? '')
      setStateCode(
        company.state_code ?? ''
      )
      setIsActive(company.is_active)
    } else {
      setName('')
      setCompanyAddress('')
      setGstNumber('')
      setState('')
      setStateCode('')
      setIsActive(true)
    }

    setLogoFile(null)
    setLogoPreview(null)
    setRemoveExistingLogo(false)
    setError('')
  }, [company])

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null)
      return
    }

    const previewUrl = URL.createObjectURL(logoFile)
    setLogoPreview(previewUrl)

    return () => URL.revokeObjectURL(previewUrl)
  }, [logoFile])

  const handleLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null

    if (!file) {
      return
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']

    if (!allowedTypes.includes(file.type)) {
      setError('Please choose a JPG, PNG, or WebP logo.')
      event.target.value = ''
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('The logo must be 2 MB or smaller.')
      event.target.value = ''
      return
    }

    setError('')
    setLogoFile(file)
    setRemoveExistingLogo(false)
  }

  const getErrorMessage = (error: any, fallback: string) => {
    const detail = error.response?.data?.detail

    if (typeof detail === 'string') {
      return detail
    }

    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) => item?.msg)
        .filter((message): message is string => typeof message === 'string')

      if (messages.length > 0) {
        return messages.join('. ')
      }
    }

    return fallback
  }

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    setError('')
    setLoading(true)

    try {
      let savedCompany: Company

      if (company) {
        const data: CompanyUpdate = {
          name,
          company_address:
            companyAddress || null,
          gst_number:
            gstNumber || null,
          state:
            state || null,
          state_code:
            stateCode || null,
          is_active: isActive,
        }

        savedCompany = await updateCompany(
          company.id,
          data
        )
      } else {
        const data: CompanyCreate = {
          name,
          company_address:
            companyAddress || null,
          gst_number:
            gstNumber || null,
          state:
            state || null,
          state_code:
            stateCode || null,
        }

        savedCompany = await createCompany(data)
      }

      // The company is saved from here on.  A logo problem is reported
      // rather than keeping the form open, where a second submit would
      // create the company again.
      let warning: string | undefined

      try {
        if (logoFile) {
          await uploadCompanyLogo(savedCompany.id, logoFile)
        } else if (company?.logo && removeExistingLogo) {
          await removeCompanyLogo(savedCompany.id)
        }
      } catch (logoError: unknown) {
        const reason = getApiErrorMessage(logoError, '')

        warning = `The company was ${
          isEditMode ? 'saved' : 'created'
        }, but the logo could not be updated${
          reason ? ` (${reason})` : ''
        }. Edit the company to try again.`
      }

      onSuccess(warning)
    } catch (error: any) {
      setError(
        getErrorMessage(
          error,
          isEditMode
            ? 'Unable to update company.'
            : 'Unable to create company.'
        )
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormModal
      icon={Building2}
      title={isEditMode ? 'Edit Company' : 'Add Company'}
      subtitle={
        isEditMode
          ? 'Update company information.'
          : 'Create a new company in your CRM.'
      }
      size="lg"
      submitLabel={isEditMode ? 'Update Company' : 'Create Company'}
      busyLabel={isEditMode ? 'Updating...' : 'Creating...'}
      busy={loading}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <Field label="Company name" required>
        <input
          type="text"
          value={name}
          onChange={(event) =>
            setName(event.target.value)
          }
          required
          minLength={2}
          maxLength={255}
          placeholder="Enter company name"
          className={inputClass}
        />
      </Field>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">
          Company logo
        </span>

        <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          {logoPreview ? (
            <img
              src={logoPreview}
              alt="New company logo preview"
              className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover"
            />
          ) : company?.logo && !removeExistingLogo ? (
            <img
              src={getAssetUrl(company.logo)}
              alt={`${company.name} logo`}
              className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-xl font-semibold text-slate-600">
              {name.charAt(0).toUpperCase() || 'C'}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Upload size={16} />
                {logoFile || company?.logo ? 'Replace logo' : 'Choose logo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoChange}
                  className="sr-only"
                />
              </label>

              {(logoFile || (company?.logo && !removeExistingLogo)) && (
                <button
                  type="button"
                  onClick={() => {
                    setLogoFile(null)
                    setRemoveExistingLogo(Boolean(company?.logo))
                  }}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 size={16} />
                  Remove
                </button>
              )}
            </div>

            <p className="mt-2 text-xs text-slate-500">
              JPG, PNG, or WebP, up to 2 MB.
            </p>
          </div>
        </div>
      </div>

      <FormSection title="Address and tax">
        <Field label="Company address">
          <textarea
            value={companyAddress}
            onChange={(event) =>
              setCompanyAddress(
                event.target.value
              )
            }
            rows={3}
            placeholder="Enter company address"
            className={inputClass}
          />
        </Field>

        <FormGrid cols={3}>
          <Field label="GST number">
            <input
              type="text"
              value={gstNumber}
              onChange={(event) =>
                setGstNumber(
                  event.target.value
                )
              }
              maxLength={20}
              placeholder="03AAAAA0000A1Z5"
              className={`${inputClass} uppercase`}
            />
          </Field>

          <Field label="State">
            <input
              type="text"
              value={state}
              onChange={(event) =>
                setState(
                  event.target.value
                )
              }
              maxLength={100}
              placeholder="Punjab"
              className={inputClass}
            />
          </Field>

          <Field label="State code">
            <input
              type="text"
              value={stateCode}
              onChange={(event) =>
                setStateCode(
                  event.target.value
                )
              }
              maxLength={10}
              placeholder="03"
              className={inputClass}
            />
          </Field>
        </FormGrid>
      </FormSection>

      {/* Active status - Edit only */}
      {isEditMode && (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 hover:bg-slate-50">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) =>
              setIsActive(
                event.target.checked
              )
            }
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500/30"
          />

          <span>
            <span className="block text-sm font-medium text-slate-900">
              Active company
            </span>

            <span className="mt-0.5 block text-xs text-slate-500">
              Inactive companies can remain in the CRM without being active.
            </span>
          </span>
        </label>
      )}
    </FormModal>
  )
}

export default CompanyForm
