import { useEffect, useState } from 'react'
import { FileText, UserCog } from 'lucide-react'

import { getRole } from '../../api/roles'
import type { Role } from '../../types/role'
import Avatar from '../../components/ui/Avatar'
import {
    DetailChip,
    DetailIcon,
    DetailModal,
    DetailRows,
    DetailSection,
    DetailText,
} from '../../components/ui/DetailModal'

interface RoleViewProps {
    roleId: number,
    onClose: () => void,
}

function RoleView({
    roleId,
    onClose,
}: RoleViewProps) {
    const [role, setRole] = useState<Role | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        const loadRole = async () => {
            try {
                setLoading(true)
                setError('')

                const data = await getRole(roleId)

                setRole(data)
            } catch (error: any) {
                if (error.response?.data?.detail) {
                    setError(error.response.data.detail)
                } else {
                    setError('Unable to load role.')
                }
            } finally {
                setLoading(false)
            }
        }

        loadRole()
    }, [roleId])

    if (loading || error || !role) {
        return (
            <DetailModal
                title="Role details"
                media={<DetailIcon icon={UserCog} />}
                size="md"
                onClose={onClose}
            >
                {loading ? (
                    <div className="py-10 text-center text-sm text-slate-500">
                        Loading role...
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

    return (
        <DetailModal
            title={role.name}
            subtitle="Role that groups permissions for users"
            media={<Avatar name={role.name} size="lg" />}
            pills={<DetailChip icon={UserCog}>Role</DetailChip>}
            footerNote={`Role #${role.id}`}
            size="md"
            onClose={onClose}
        >
            <DetailSection title="Description">
                <DetailText icon={FileText}>
                    {role.description || 'No description provided.'}
                </DetailText>
            </DetailSection>

            <DetailSection title="Reference">
                <DetailRows rows={[['Role ID', `#${role.id}`]]} />
            </DetailSection>
        </DetailModal>
    )
}

export default RoleView
