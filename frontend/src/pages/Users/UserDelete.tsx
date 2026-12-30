import { useState } from "react"

import ConfirmModal from "../../components/ui/ConfirmModal"

import { deleteUser } from "../../api/users"

interface UserDeleteProps {
    userId: number
    userName: string
    onClose: () => void
    onSuccess: () => void
}

function UserDelete({
    userId,
    userName,
    onClose,
    onSuccess,
}: UserDeleteProps) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleDelete = async () => {
        try {
            setLoading(true)
            setError('')

            await deleteUser(userId)

            onSuccess()
        } catch (error: any) {
            if (error.response?.data?.detail) {
                setError(error.response.data.detail)
            } else {
                setError('Unable to delete user.')
            }
        } finally {
            setLoading(false)
        }
    }

    return (
        <ConfirmModal
            title="Delete user?"
            confirmLabel="Delete User"
            busyLabel="Deleting..."
            busy={loading}
            error={error}
            onConfirm={handleDelete}
            onClose={onClose}
        >
            <strong>{userName}</strong> will be removed. This action cannot be undone.
        </ConfirmModal>
    )
}

export default UserDelete
