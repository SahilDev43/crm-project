import ConfirmModal from '../../components/ui/ConfirmModal'

interface PermissionDeleteProps {
  permissionName: string
  loading: boolean
  error: string
  onClose: () => void
  onConfirm: () => void
}

function PermissionDelete({
  permissionName,
  loading,
  error,
  onClose,
  onConfirm,
}: PermissionDeleteProps) {
  return (
    <ConfirmModal
      title="Delete permission?"
      confirmLabel="Delete Permission"
      busyLabel="Deleting..."
      busy={loading}
      error={error}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <strong>{permissionName}</strong> will be removed. This action cannot be undone.
    </ConfirmModal>
  )
}

export default PermissionDelete
