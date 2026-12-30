import ConfirmModal from '../../components/ui/ConfirmModal'

interface RoleDeleteProps {
  roleName: string
  loading: boolean
  error: string
  onClose: () => void
  onConfirm: () => void
}

function RoleDelete({
  roleName,
  loading,
  error,
  onClose,
  onConfirm,
}: RoleDeleteProps) {
  return (
    <ConfirmModal
      title="Delete role?"
      confirmLabel="Delete Role"
      busyLabel="Deleting..."
      busy={loading}
      error={error}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <strong>{roleName}</strong> will be removed. This action cannot be undone.
    </ConfirmModal>
  )
}

export default RoleDelete
