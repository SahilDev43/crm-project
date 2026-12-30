import { useEffect, useState } from 'react'
import { Trash2, Upload, UserPlus } from 'lucide-react'

import { Field, FormGrid, FormModal, FormSection, inputClass } from '../../components/ui/FormModal'

import { createUser, uploadUserProfileImage } from '../../api/users'
import { getApiErrorMessage } from '../../api/errors'
import { getCompanies } from '../../api/companies'
import { getRoles } from '../../api/roles'

import type { UserCreate } from '../../types/user'
import type { Company } from '../../types/company'
import type { Role } from '../../types/role'


interface UserFormProps {
  onClose: () => void
  // `warning` is set when the user was saved but the photo was not.
  onSuccess: (warning?: string) => void
}

function UserForm({
  onClose,
  onSuccess,
}: UserFormProps) {
  const [companies, setCompanies] =
    useState<Company[]>([])

  const [roles, setRoles] =
    useState<Role[]>([])

  const [form, setForm] =
    useState<UserCreate>({
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      password: '',
      company_id: 0,
      role_id: null,
    })

  const [loading, setLoading] =
    useState(false)

  const [loadingOptions, setLoadingOptions] =
    useState(true)

  const [error, setError] =
    useState('')

  const [imageFile, setImageFile] =
    useState<File | null>(null)

  const [imagePreview, setImagePreview] =
    useState<string | null>(null)

  useEffect(() => {
    if (!imageFile) {
      setImagePreview(null)
      return
    }

    const previewUrl = URL.createObjectURL(imageFile)
    setImagePreview(previewUrl)

    return () => URL.revokeObjectURL(previewUrl)
  }, [imageFile])

  useEffect(() => {
    const loadOptions = async () => {
      try {
        setLoadingOptions(true)

        const [
          companiesData,
          rolesData,
        ] = await Promise.all([
          getCompanies({ page_size: 100 }),
          getRoles(),
        ])

        setCompanies(companiesData.items)
        setRoles(rolesData)
      } catch (error: any) {
        if (error.response?.data?.detail) {
          setError(
            error.response.data.detail
          )
        } else {
          setError(
            'Unable to load companies and roles.'
          )
        }
      } finally {
        setLoadingOptions(false)
      }
    }

    loadOptions()
  }, [])

  const handleChange = (
    event: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]:
        name === 'company_id'
          ? Number(value)
          : name === 'role_id'
            ? value
              ? Number(value)
              : null
            : value,
    }))
  }

  const handleImageChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]

    if (!file) {
      return
    }

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      event.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('The image must be 5 MB or smaller.')
      event.target.value = ''
      return
    }

    setError('')
    setImageFile(file)
  }

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    setError('')

    if (!form.company_id) {
      setError('Please select a company.')
      return
    }

    let newUser

    try {
      setLoading(true)

      newUser = await createUser({
        ...form,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        phone: form.phone?.trim() || null,
      })
    } catch (error: any) {
      if (error.response?.data?.detail) {
        setError(
          error.response.data.detail
        )
      } else {
        setError(
          'Unable to create user.'
        )
      }
      setLoading(false)
      return
    }

    // The user exists from here on.  A failed photo upload must not keep
    // the form open, or submitting again would report a duplicate email.
    let warning: string | undefined

    if (imageFile) {
      try {
        await uploadUserProfileImage(newUser.id, imageFile)
      } catch (error: unknown) {
        const reason = getApiErrorMessage(error, '')

        warning = `The user was created, but the photo could not be uploaded${
          reason ? ` (${reason})` : ''
        }. Edit the user to add it again.`
      }
    }

    setLoading(false)
    onSuccess(warning)
  }

  return (
    <FormModal
      icon={UserPlus}
      title="Add User"
      subtitle="Create a new CRM user."
      submitLabel="Create User"
      busyLabel="Creating..."
      busy={loading}
      submitDisabled={loadingOptions}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">
          Profile photo
        </span>

        <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          {imagePreview ? (
            <img
              src={imagePreview}
              alt="New profile photo preview"
              className="h-16 w-16 shrink-0 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xl font-semibold text-slate-600">
              {form.first_name.charAt(0).toUpperCase() || 'U'}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Upload size={16} />
                {imageFile ? 'Replace photo' : 'Choose photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="sr-only"
                />
              </label>

              {imageFile && (
                <button
                  type="button"
                  onClick={() => setImageFile(null)}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 size={16} />
                  Remove
                </button>
              )}
            </div>

            <p className="mt-2 text-xs text-slate-500">
              JPG, PNG, or WebP, up to 5 MB.
            </p>
          </div>
        </div>
      </div>

      <FormGrid>
        <Field label="First name" required>
          <input
            name="first_name"
            value={form.first_name}
            onChange={handleChange}
            required
            minLength={2}
            maxLength={100}
            className={inputClass}
            placeholder="John"
          />
        </Field>

        <Field label="Last name" required>
          <input
            name="last_name"
            value={form.last_name}
            onChange={handleChange}
            required
            minLength={2}
            maxLength={100}
            className={inputClass}
            placeholder="Doe"
          />
        </Field>
      </FormGrid>

      <FormGrid>
        <Field label="Email" required>
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            required
            className={inputClass}
            placeholder="john@example.com"
          />
        </Field>

        <Field label="Phone">
          <input
            type="tel"
            name="phone"
            value={form.phone ?? ''}
            onChange={handleChange}
            className={inputClass}
            placeholder="9876543210"
          />
        </Field>
      </FormGrid>

      <FormSection title="Account access">
        <Field label="Password" required hint="At least 8 characters.">
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            required
            minLength={8}
            className={inputClass}
            placeholder="••••••••"
          />
        </Field>

        <FormGrid>
          <Field label="Company" required>
            <select
              name="company_id"
              value={form.company_id || ''}
              onChange={handleChange}
              required
              disabled={loadingOptions}
              className={inputClass}
            >
              <option value="">
                {loadingOptions
                  ? 'Loading companies...'
                  : 'Select company'}
              </option>

              {companies.map((company) => (
                <option
                  key={company.id}
                  value={company.id}
                >
                  {company.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Role">
            <select
              name="role_id"
              value={form.role_id ?? ''}
              onChange={handleChange}
              disabled={loadingOptions}
              className={inputClass}
            >
              <option value="">
                No role
              </option>

              {roles.map((role) => (
                <option
                  key={role.id}
                  value={role.id}
                >
                  {role.name}
                </option>
              ))}
            </select>
          </Field>
        </FormGrid>
      </FormSection>
    </FormModal>
  )
}

export default UserForm
