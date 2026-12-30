import { useState } from "react"
import { KeyRound } from 'lucide-react'

import { Field, FormModal, inputClass } from '../../components/ui/FormModal'

import { createCompanyApiKey } from "../../api/companies"

interface CompanyApiKeyFormProps {
    companyId: number
    onClose: () => void
    onSuccess: (apiKey: string) => void
}

function CompanyApiKeyForm({
    companyId,
    onClose,
    onSuccess,
}: CompanyApiKeyFormProps) {
    const [name, setName] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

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
            const response = await createCompanyApiKey(
                companyId,
                { name }
            )

            onSuccess(response.api_key)
        } catch (error: any) {
            setError(
                getErrorMessage(error, 'Unable to create API key.')
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormModal
            icon={KeyRound}
            title="Create API Key"
            subtitle="Generate a new company API key."
            size="sm"
            submitLabel="Create API Key"
            busyLabel="Creating..."
            busy={loading}
            error={error}
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            <Field
                label="API key name"
                required
                hint="Give this key a name so you know where it is being used."
            >
                <input
                    type="text"
                    value={name}
                    onChange={(event) =>
                        setName(event.target.value)
                    }
                    required
                    minLength={2}
                    maxLength={100}
                    placeholder="e.g. Production API"
                    className={inputClass}
                />
            </Field>
        </FormModal>
    )
}

export default CompanyApiKeyForm
