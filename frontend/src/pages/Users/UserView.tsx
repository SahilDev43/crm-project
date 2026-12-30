import { useEffect, useState, useRef } from 'react'
import { Building2, Camera, Mail, Phone, Trash2, UserCog, UserRound } from 'lucide-react'

import { getUser, uploadUserProfileImage, removeUserProfileImage } from '../../api/users'
import { getCompanies } from '../../api/companies'
import { getRoles } from '../../api/roles'
import { getAssetUrl } from '../../api/client'
import type { User } from '../../types/user'
import type { Company } from '../../types/company'
import type { Role } from '../../types/role'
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

interface UserViewProps {
    userId: number
    onClose: () => void
}

function UserView({
    userId,
    onClose,
}: UserViewProps) {
    const [user, setUser] = useState<User | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [companies, setCompanies] = useState<Company[]>([])
    const [roles, setRoles] = useState<Role[]>([])
    const [uploadingImage, setUploadingImage] = useState(false)
    const [imageError, setImageError] = useState('')
    const fileInputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        const loadUser = async () => {
            try {
                setLoading(true)
                setError('')

                const [userData, companiesData, rolesData] =
                    await Promise.all([
                        getUser(userId),
                        getCompanies({ page_size: 100 }),
                        getRoles(),
                    ])

                setUser(userData)
                setCompanies(companiesData.items)
                setRoles(rolesData)
            } catch (error: any) {
                if (error.response?.data?.detail) {
                    setError(error.response.data.detail)
                } else {
                    setError('unable to load user.')
                }
            } finally {
                setLoading(false)
            }
        }
        loadUser()
    }, [userId])

    const companyName = companies.find((company) => company.id === user?.company_id)?.name ?? '-'
    const roleName = roles.find((role) => role.id === user?.role_id)?.name ?? '-'

    const handleImageUpload = async (
        event: React.ChangeEvent<HTMLInputElement>
    ) => {
        const file = event.target.files?.[0]

        if (!file) {
            return
        }

        setImageError('')

        if (!file.type.startsWith('image/')) {
            setImageError('Please select an image file.')
            return
        }

        if (file.size > 5 * 1024 * 1024) {
            setImageError('Image size must be less than 5 MB.')
            return
        }

        try {
            setUploadingImage(true)

            const updateUser =
                await uploadUserProfileImage(
                    userId,
                    file
                )
            setUser(updateUser)
        } catch (error: any) {
            if (error.response?.data?.detail) {
                setImageError(
                    error.response.data.detail
                )
            } else {
                setImageError(
                    'Unable to upload profile image'
                )
            }
        } finally {
            setUploadingImage(false)

            if (fileInputRef.current) {
                fileInputRef.current.value = ''
            }
        }
    }

    const handleRemoveImage = async () => {
        try {
            setUploadingImage(true)
            setImageError('')

            const updatedUser =
                await removeUserProfileImage(userId)

            setUser(updatedUser)
        } catch (error: any) {
            if (error.response?.data?.detail) {
                setImageError(
                    error.response.data.detail
                )
            } else {
                setImageError(
                    'Unable to remove profile image.'
                )
            }
        } finally {
            setUploadingImage(false)
        }
    }

    if (loading || error || !user) {
        return (
            <DetailModal
                title="User details"
                media={<DetailIcon icon={UserRound} />}
                onClose={onClose}
            >
                {loading ? (
                    <div className="py-10 text-center text-sm text-slate-500">
                        Loading user...
                    </div>
                ) : (
                    error && (
                        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                            {error}
                        </div>
                    )
                )}
            </DetailModal>
        )
    }

    const fullName = `${user.first_name} ${user.last_name}`

    return (
        <DetailModal
            title={fullName}
            subtitle={`${user.email} · Added ${formatDate(user.created_at)}`}
            media={
                <div className="relative shrink-0">

                    {user.profile_image ? (
                        <img
                            src={getAssetUrl(user.profile_image)}
                            alt={fullName}
                            className="h-14 w-14 rounded-2xl object-cover"
                        />
                    ) : (
                        <Avatar name={fullName} size="lg" />
                    )}

                    <button
                        type="button"
                        onClick={() =>
                            fileInputRef.current?.click()
                        }
                        disabled={uploadingImage}
                        className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-white shadow ring-2 ring-white hover:bg-red-700 disabled:opacity-50"
                        title="Change profile image"
                    >
                        <Camera size={13} />
                    </button>

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                    />

                </div>
            }
            pills={
                <>
                    <StatusPill
                        label={user.is_active ? 'Active' : 'Inactive'}
                        tone={user.is_active ? 'green' : 'slate'}
                    />
                    {roleName !== '-' && <DetailChip icon={UserCog}>{roleName}</DetailChip>}
                    {companyName !== '-' && <DetailChip icon={Building2}>{companyName}</DetailChip>}
                </>
            }
            actions={
                user.profile_image && (
                    <button
                        type="button"
                        onClick={handleRemoveImage}
                        disabled={uploadingImage}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                        <Trash2 size={15} />

                        {uploadingImage
                            ? 'Processing...'
                            : 'Remove Image'}
                    </button>
                )
            }
            footerNote={`User #${user.id}`}
            onClose={onClose}
        >
            {imageError && (
                <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                    {imageError}
                </div>
            )}

            <DetailSection title="Contact">
                <DetailGrid>
                    <DetailTile icon={Mail} label="Email" value={user.email} href={`mailto:${user.email}`} />
                    <DetailTile icon={Phone} label="Phone" value={user.phone} />
                </DetailGrid>
            </DetailSection>

            <DetailSection title="Access">
                <DetailGrid>
                    <DetailTile icon={Building2} label="Company" value={companyName === '-' ? '' : companyName} />
                    <DetailTile icon={UserCog} label="Role" value={roleName === '-' ? '' : roleName} />
                </DetailGrid>
            </DetailSection>

            <DetailSection title="Record">
                <DetailRows
                    rows={[
                        ['User ID', `#${user.id}`],
                        ['Created', formatDateTime(user.created_at)],
                        ['Last updated', user.updated_at ? formatDateTime(user.updated_at) : ''],
                    ]}
                />
            </DetailSection>
        </DetailModal>
    )
}

export default UserView
