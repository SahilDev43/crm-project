import { useState } from 'react'

import ConfirmModal from '../../components/ui/ConfirmModal'

import { deleteLead } from '../../api/leads'

interface LeadDeleteProps {
  leadId: number
  leadName: string
  onClose: () => void
  onSuccess: () => void
}

function LeadDelete({ leadId, leadName, onClose, onSuccess }: LeadDeleteProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleDelete = async () => {
    try {
      setLoading(true)
      setError('')
      await deleteLead(leadId)
      onSuccess()
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to delete lead.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <ConfirmModal
      title="Delete lead?"
      confirmLabel="Delete Lead"
      busyLabel="Deleting..."
      busy={loading}
      error={error}
      onConfirm={handleDelete}
      onClose={onClose}
    >
      <strong>{leadName}</strong> will be removed. This action cannot be undone.
    </ConfirmModal>
  )
}

export default LeadDelete
