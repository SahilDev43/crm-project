import { useEffect, useState } from 'react'
import { Trash2, Upload, UserCog } from 'lucide-react'

import { Field, FormGrid, FormModal, FormSection, inputClass } from '../../components/ui/FormModal'

import {
  getUser,
  updateUser,
  uploadUserProfileImage,
  removeUserProfileImage,
} from '../../api/users'
import { getApiErrorMessage } from '../../api/errors'
import { getCompanies } from '../../api/companies'
import { getRoles } from '../../api/roles'
import { getAssetUrl } from '../../api/client'

import type { User, UserUpdate } from '../../types/user'
import type { Company } from '../../types/company'
import type { Role } from '../../types/role'

interface UserEditProps {
  userId: number
  onClose: () => void
  // `warning` is set when the user was saved but the photo was not.
  onSuccess: (warning?: string) => void
}

function UserEdit({
  userId,
  onClose,
  onSuccess,
}: UserEditProps) {
  const [user, setUser] = useState<User | null>(null)
  const [companies, setCompanies] = useState<Company[]>([])
  const [roles, setRoles] = useState<Role[]>([])

  const [form, setForm] = useState<UserUpdate>({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    password: '',
    company_id: null,
    role_id: null,
    is_active: true,
  })

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [removeExistingImage, setRemoveExistingImage] = useState(false)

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
    const loadData = async () => {
      try {
        setLoading(true)
        setError('')

        const [
          userData,
          companiesData,
          rolesData,
        ] = await Promise.all([
          getUser(userId),
          getCompanies({ page_size: 100 }),
          getRoles(),
        ])

        setUser(userData)
        setCompanies(companiesData.items)
        setRoles(rolesData)

        setForm({
          first_name: userData.first_name,
          last_name: userData.last_name,
          email: userData.email,
          phone: userData.phone ?? '',
          password: '',
          company_id: userData.company_id,
          role_id: userData.role_id,
          is_active: userData.is_active,
        })

        setImageFile(null)
        setRemoveExistingImage(false)
      } catch (error: any) {
        if (error.response?.data?.detail) {
          setError(error.response.data.detail)
        } else {
          setError('Unable to load user.')
        }
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [userId])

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
          ? value ? Number(value) : null
          : name === 'role_id'
            ? value ? Number(value) : null
            : name === 'is_active'
              ? value === 'true'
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
    setRemoveExistingImage(false)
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

    try {
      setSaving(true)

      const updateData: UserUpdate = {
        first_name: form.first_name,
        last_name: form.last_name,
        email: form.email,
        phone: form.phone || null,
        company_id: form.company_id,
        role_id: form.role_id,
        is_active: form.is_active,
      }

      // Only send a password when the user entered one.
      if (form.password) {
        updateData.password = form.password
      }

      await updateUser(userId, updateData)

      // The details are saved; a photo problem is reported, not treated
      // as a failed save.
      let warning: string | undefined

      try {
        if (imageFile) {
          await uploadUserProfileImage(userId, imageFile)
        } else if (user?.profile_image && removeExistingImage) {
          await removeUserProfileImage(userId)
        }
      } catch (error: unknown) {
        const reason = getApiErrorMessage(error, '')

        warning = `The user was saved, but the photo could not be updated${
          reason ? ` (${reason})` : ''
        }.`
      }

      onSuccess(warning)
    } catch (error: any) {
      if (error.response?.data?.detail) {
        setError(error.response.data.detail)
      } else {
        setError('Unable to update user.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal
      icon={UserCog}
      title="Edit User"
      subtitle={user ? `Editing user #${user.id}` : 'Update user information'}
      submitLabel="Save Changes"
      busyLabel="Saving..."
      busy={saving}
      loading={loading}
      loadingText="Loading user..."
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
          ) : user?.profile_image && !removeExistingImage ? (
            <img
              src={getAssetUrl(user.profile_image)}
              alt={`${user.first_name} ${user.last_name}`}
              className="h-16 w-16 shrink-0 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xl font-semibold text-slate-600">
              {(form.first_name ?? '').charAt(0).toUpperCase() || 'U'}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Upload size={16} />
                {imageFile || user?.profile_image ? 'Replace photo' : 'Choose photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="sr-only"
                />
              </label>

              {(imageFile || (user?.profile_image && !removeExistingImage)) && (
                <button
                  type="button"
                  onClick={() => {
                    setImageFile(null)
                    setRemoveExistingImage(Boolean(user?.profile_image))
                  }}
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
            value={form.first_name ?? ''}
            onChange={handleChange}
            required
            className={inputClass}
          />
        </Field>

        <Field label="Last name" required>
          <input
            name="last_name"
            value={form.last_name ?? ''}
            onChange={handleChange}
            required
            className={inputClass}
          />
        </Field>
      </FormGrid>

      <FormGrid>
        <Field label="Email" required>
          <input
            type="email"
            name="email"
            value={form.email ?? ''}
            onChange={handleChange}
            required
            className={inputClass}
          />
        </Field>

        <Field label="Phone">
          <input
            type="tel"
            name="phone"
            value={form.phone ?? ''}
            onChange={handleChange}
            className={inputClass}
          />
        </Field>
      </FormGrid>

      <FormSection title="Account access">
        <FormGrid>
          <Field label="New password" hint="At least 8 characters.">
            <input
              type="password"
              name="password"
              value={form.password ?? ''}
              onChange={handleChange}
              minLength={8}
              placeholder="Leave blank to keep current"
              className={inputClass}
            />
          </Field>

          <Field label="Status">
            <select
              name="is_active"
              value={String(form.is_active)}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="true">
                Active
              </option>

              <option value="false">
                Inactive
              </option>
            </select>
          </Field>
        </FormGrid>

        <FormGrid>
          <Field label="Company" required>
            <select
              name="company_id"
              value={form.company_id ?? ''}
              onChange={handleChange}
              required
              className={inputClass}
            >
              <option value="">
                Select company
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

export default UserEdit
