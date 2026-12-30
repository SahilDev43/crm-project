import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

// Set VITE_API_BASE_URL (see .env.example) when the API is not on the
// local development address.
const API_BASE_URL: string =
    import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'

const apiClient = axios.create({
    baseURL: API_BASE_URL,
})

/** Fired on `window` when the session can no longer be renewed. */
export const AUTH_LOGOUT_EVENT = 'auth:logout'

/**
 * Uploaded files are stored as paths relative to the API server.  Resolve
 * those paths before using them in the frontend, which runs on a different
 * origin during development.
 */
export const getAssetUrl = (path: string): string => {
    if (/^https?:\/\//i.test(path)) {
        return path
    }

    const baseUrl = apiClient.defaults.baseURL

    if (!baseUrl) {
        return path
    }

    const apiOrigin = new URL(baseUrl).origin
    const assetPath = path.startsWith('/') ? path : `/${path}`

    return new URL(assetPath, apiOrigin).toString()
}

apiClient.interceptors.request.use((config) => {
    const accessToken = localStorage.getItem('access_token')

    if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`
    }

    return config
})

/**
 * FastAPI reports request-validation failures (HTTP 422) as a list:
 * `{ detail: [{ loc: ['body', 'password'], msg: 'String should have at least 8 characters' }] }`.
 * Forms across the app show `error.response.data.detail` as text, so turn
 * that list into one readable sentence, e.g.
 * "Password: must be at least 8 characters."
 */
const fieldLabel = (loc: unknown): string => {
    if (!Array.isArray(loc)) {
        return ''
    }

    const parts = loc.filter(
        (part) => part !== 'body' && part !== 'query' && part !== 'path',
    )
    const name = parts.filter((part) => typeof part === 'string').pop()

    if (typeof name !== 'string') {
        return ''
    }

    const words = name.replace(/_id$/, '').replace(/_/g, ' ')

    return words.charAt(0).toUpperCase() + words.slice(1)
}

const friendlyMessage = (msg: string): string =>
    msg
        .replace(/^String should have at least (\d+) characters?$/, 'must be at least $1 characters')
        .replace(/^String should have at most (\d+) characters?$/, 'must be at most $1 characters')
        .replace(/^Field required$/, 'is required')
        .replace(/^Input should be /, 'must be ')
        .replace(/^Value error, /, '')
        .replace(/^value is not a valid email address.*$/, 'is not a valid email address')

export const formatValidationDetail = (detail: unknown): string | null => {
    if (!Array.isArray(detail) || detail.length === 0) {
        return null
    }

    const lines = detail
        .map((item) => {
            if (!item || typeof item !== 'object' || typeof item.msg !== 'string') {
                return ''
            }

            const label = fieldLabel(item.loc)
            const message = friendlyMessage(item.msg)

            return label ? `${label}: ${message}` : message
        })
        .filter(Boolean)

    return lines.length > 0 ? `${lines.join('. ')}.` : null
}

type RetriableRequest = InternalAxiosRequestConfig & { _retried?: boolean }

const isAuthEndpoint = (url: string | undefined): boolean =>
    /(^|\/)auth\/(login|refresh|logout)\/?(\?|$)/.test(url ?? '')

// One refresh at a time: every request that hits a 401 while a refresh is
// running waits for the same promise instead of starting its own.
let refreshInFlight: Promise<string> | null = null

const refreshAccessToken = (): Promise<string> => {
    if (!refreshInFlight) {
        refreshInFlight = (async () => {
            const refreshToken = localStorage.getItem('refresh_token')

            if (!refreshToken) {
                throw new Error('No refresh token')
            }

            // Bare axios: this call must not pass through the interceptors.
            const response = await axios.post<{ access_token: string }>(
                `${API_BASE_URL.replace(/\/$/, '')}/auth/refresh`,
                { refresh_token: refreshToken },
            )

            localStorage.setItem('access_token', response.data.access_token)

            return response.data.access_token
        })().finally(() => {
            refreshInFlight = null
        })
    }

    return refreshInFlight
}

const endSession = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    window.dispatchEvent(new Event(AUTH_LOGOUT_EVENT))
}

apiClient.interceptors.response.use(
    (response) => response,
    async (error: AxiosError<{ detail?: unknown }>) => {
        const original = error.config as RetriableRequest | undefined

        // Expired access token: renew it once and repeat the request.
        if (
            error.response?.status === 401 &&
            original &&
            !original._retried &&
            !isAuthEndpoint(original.url)
        ) {
            original._retried = true

            let accessToken: string

            try {
                accessToken = await refreshAccessToken()
            } catch {
                endSession()
                return Promise.reject(error)
            }

            original.headers.Authorization = `Bearer ${accessToken}`

            return apiClient(original)
        }

        const data = error?.response?.data

        if (data && typeof data === 'object') {
            const message = formatValidationDetail(data.detail)

            if (message) {
                data.detail = message
            }
        }

        return Promise.reject(error)
    },
)

export default apiClient
