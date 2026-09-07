import axios from 'axios'

import apiClient from './client'

/**
 * The AI endpoint lives at the API server root (`/ask-ai`), not under the
 * `/api/v1` prefix the rest of the client uses, so resolve the origin from
 * the shared client's base URL and talk to it directly.
 */
const apiOrigin = (() => {
    const baseUrl = apiClient.defaults.baseURL

    return baseUrl ? new URL(baseUrl).origin : ''
})()

interface AskAiResponse {
    question: string
    answer?: string
    error?: string
}

/**
 * Send a question to the backend chatbot and return its answer.  The
 * endpoint replies with HTTP 502 and `{ error }` when the upstream AI
 * gateway is unavailable, so surface that message instead of a raw failure.
 */
export const askAi = async (question: string): Promise<string> => {
    try {
        const response = await axios.get<AskAiResponse>(
            `${apiOrigin}/ask-ai`,
            { params: { question } },
        )

        return response.data.answer ?? 'No answer was returned.'
    } catch (error) {
        if (
            axios.isAxiosError<AskAiResponse>(error) &&
            error.response?.data?.error
        ) {
            throw new Error(error.response.data.error)
        }

        throw new Error('Could not reach the assistant. Please try again.')
    }
}
