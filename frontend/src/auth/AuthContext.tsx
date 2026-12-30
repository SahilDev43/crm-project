import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import {
  getCurrentUser,
  login as loginApi,
  logout as logoutApi,
} from '../api/auth'
import { AUTH_LOGOUT_EVENT } from '../api/client'

import type {
  LoginRequest,
  User,
} from '../types/auth'

interface AuthContextType {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  hasPermission: (permission: string) => boolean
  login: (data: LoginRequest) => Promise<void>
  /** Re-read the signed-in user (name, photo, permissions) from the API. */
  refreshUser: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
)

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({
  children,
}: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const isAuthenticated = user !== null

  const hasPermission = (permission: string): boolean => {
    return (user?.permissions ?? []).includes(permission)
  }

  useEffect(() => {
    const loadCurrentUser = async () => {
      const accessToken = localStorage.getItem(
        'access_token'
      )

      if (!accessToken) {
        setIsLoading(false)
        return
      }

      try {
        const currentUser = await getCurrentUser()

        setUser(currentUser)
      } catch {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        setUser(null)
      } finally {
        setIsLoading(false)
      }
    }

    loadCurrentUser()
  }, [])

  // The API client fires this when the session cannot be renewed.
  useEffect(() => {
    const handleLogout = () => setUser(null)

    window.addEventListener(AUTH_LOGOUT_EVENT, handleLogout)

    return () =>
      window.removeEventListener(AUTH_LOGOUT_EVENT, handleLogout)
  }, [])

  const refreshUser = useCallback(async (): Promise<void> => {
    try {
      setUser(await getCurrentUser())
    } catch {
      // Keep the current user; a dead session is handled by the API client.
    }
  }, [])

  const login = async (
    data: LoginRequest
  ): Promise<void> => {
    const tokens = await loginApi(data)

    localStorage.setItem(
      'access_token',
      tokens.access_token
    )

    localStorage.setItem(
      'refresh_token',
      tokens.refresh_token
    )

    const currentUser = await getCurrentUser()

    setUser(currentUser)
  }

  const logout = async (): Promise<void> => {
    try {
      await logoutApi()
    } finally {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated,
        hasPermission,
        login,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth must be used inside AuthProvider'
    )
  }

  return context
}