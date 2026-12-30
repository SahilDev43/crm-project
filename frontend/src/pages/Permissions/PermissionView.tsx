import { useEffect, useState } from 'react'
import { FileText, KeyRound } from 'lucide-react'

import { getPermission } from '../../api/permissions'
import type { Permission } from '../../types/permission'
import {
  DetailChip,
  DetailIcon,
  DetailModal,
  DetailRows,
  DetailSection,
  DetailText,
} from '../../components/ui/DetailModal'
import { formatDate, formatDateTime } from '../../lib/format'

interface PermissionViewProps {
  permissionId: number
  onClose: () => void
}

function PermissionView({
  permissionId,
  onClose,
}: PermissionViewProps) {
  const [permission, setPermission] =
    useState<Permission | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadPermission = async () => {
      try {
        setLoading(true)
        setError('')

        const data = await getPermission(permissionId)

        setPermission(data)
      } catch (error: any) {
        if (error.response?.data?.detail) {
          setError(error.response.data.detail)
        } else {
          setError('Unable to load permission.')
        }
      } finally {
        setLoading(false)
      }
    }

    loadPermission()
  }, [permissionId])

  if (loading || error || !permission) {
    return (
      <DetailModal
        title="Permission details"
        media={<DetailIcon icon={KeyRound} />}
        size="md"
        onClose={onClose}
      >
        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Loading permission...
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
      title={permission.name}
      subtitle={`Created ${formatDate(permission.created_at)}`}
      media={<DetailIcon icon={KeyRound} />}
      pills={<DetailChip icon={KeyRound}>Permission</DetailChip>}
      footerNote={`Permission #${permission.id}`}
      size="md"
      onClose={onClose}
    >
      <DetailSection title="Description">
        <DetailText icon={FileText}>
          {permission.description || 'No description provided.'}
        </DetailText>
      </DetailSection>

      <DetailSection title="Record">
        <DetailRows
          rows={[
            ['Permission ID', `#${permission.id}`],
            ['Created', formatDateTime(permission.created_at)],
            ['Last updated', permission.updated_at ? formatDateTime(permission.updated_at) : ''],
          ]}
        />
      </DetailSection>
    </DetailModal>
  )
}

export default PermissionView
