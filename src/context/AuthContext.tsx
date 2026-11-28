import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react'
import { apiRequest, ApiRequestError, authApi, type ApiUser, type UserRole } from '../lib/api'
import { clearPublicDestinationsCache } from '../lib/publicDestinations'
import { passwordPolicyErrors } from '../lib/password'
import { loadJSON, removeKey, saveJSON } from '../lib/storage'
import { useToast } from './ToastContext'

/** Response shape shared by /auth/me, /auth/login and /auth/register. */
type AuthResponse = { user: ApiUser }
type SignInResult = { ok: boolean; error?: string; fields?: Record<string, string>; user?: ApiUser }

export interface User {
  id?: string
  role?: UserRole
  name: string
  email: string
  phone?: string
}

export interface AuthRequest {
  reason?: string
  next?: string
  pendingWishlist?: string
}

interface AuthValue {
  user: User | null
  /** False until the session cookie has been checked against /auth/me. */
  authReady: boolean
  signIn: (email: string, password: string) => Promise<SignInResult>
  signUp: (
    user: User,
    password: string,
  ) => Promise<{ ok: boolean; error?: string; fields?: Record<string, string> }>
  signOut: () => void
  updateUser: (patch: Partial<User>) => void
  authRequest: AuthRequest | null
  openAuth: (reason?: string, next?: string, pendingWishlist?: string) => void
  closeAuth: () => void
  /** Shared abort controller ref so session end aborts all in-flight syncs. */
  syncAbortRef: MutableRefObject<AbortController | null>
  /** Last pending wishlist slug granted upon sign-in/sign-up; consumed by FavoritesContext. */
  pendingWishlistSlug: string | null
  clearPendingWishlistSlug: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

const DEFAULT_USER: User = {
  name: '',
  email: '',
}

function mergeAccount(account: ApiUser, previous?: User | null): User {
  return {
    ...DEFAULT_USER,
    ...previous,
    id: account.id,
    role: account.role,
    name: account.fullName,
    email: account.email,
  }
}

function authError(error: unknown): { error: string; fields?: Record<string, string> } {
  if (error instanceof ApiRequestError) {
    return { error: error.message, fields: error.fields }
  }
  return { error: 'Something went wrong. Please try again.' }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { notify, clearToast } = useToast()
  const [user, setUser] = useState<User | null>(() => loadJSON<User | null>('user', null))
  const [authReady, setAuthReady] = useState(false)
  const [authRequest, setAuthRequest] = useState<AuthRequest | null>(null)
  const [pendingWishlistSlug, setPendingWishlistSlug] = useState<string | null>(null)
  const syncAbortRef = useRef<AbortController | null>(null)

  useEffect(() => saveJSON('user', user), [user])

  // One probe decides authReady: the cookie is HttpOnly, so /auth/me is the only
  // way to know whether a session exists.
  useEffect(() => {
    let active = true
    removeKey('authToken')

    apiRequest<AuthResponse>('/auth/me')
      .then((result) => {
        if (active) setUser((previous) => mergeAccount(result.user, previous))
      })
      .catch((error: unknown) => {
        if (!active) return
        if (error instanceof ApiRequestError && (error.status === 401 || error.status === 403)) {
          setUser(null)
          notify(
            error.status === 401
              ? 'Your session expired. Your saved trips are still on this device; sign in again to continue.'
              : 'Your account no longer has access. Your saved trips are still on this device.',
          )
        }
      })
      .finally(() => {
        if (active) setAuthReady(true)
      })
    return () => {
      active = false
    }
  }, [notify])

  const openAuth = useCallback((reason?: string, next?: string, pendingWishlist?: string) => {
    setAuthRequest({ reason, next, pendingWishlist })
  }, [])

  const closeAuth = useCallback(() => setAuthRequest(null), [])

  const clearPendingWishlistSlug = useCallback(() => setPendingWishlistSlug(null), [])

  const applyPending = useCallback(() => {
    if (authRequest?.pendingWishlist) {
      setPendingWishlistSlug(authRequest.pendingWishlist)
    }
  }, [authRequest])

  const signIn = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      const clean = email.trim().toLowerCase()
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) {
        return { ok: false, error: 'Check the highlighted field.', fields: { email: 'Enter a valid email address.' } }
      }
      if (!password) {
        return { ok: false, error: 'Check the highlighted field.', fields: { password: 'Enter your password.' } }
      }

      try {
        const result = await apiRequest<AuthResponse>('/auth/login', {
          method: 'POST',
          body: { email: clean, password },
        })
        setUser((previous) => mergeAccount(result.user, previous))
        setAuthReady(true)
        applyPending()
        setAuthRequest(null)
        return { ok: true, user: result.user }
      } catch (error) {
        return { ok: false, ...authError(error) }
      }
    },
    [applyPending],
  )

  const signUp = useCallback(
    async (
      profile: User,
      password: string,
    ): Promise<{ ok: boolean; error?: string; fields?: Record<string, string> }> => {
      const fullName = profile.name.trim().replace(/\s+/g, ' ')
      const clean = profile.email.trim().toLowerCase()
      if (fullName.length < 2) {
        return { ok: false, error: 'Check the highlighted field.', fields: { fullName: 'Enter your full name.' } }
      }
      if (fullName.length > 80) {
        return {
          ok: false,
          error: 'Check the highlighted field.',
          fields: { fullName: 'Name must be 80 characters or fewer.' },
        }
      }
      if (!/^[\p{L}\p{M}][\p{L}\p{M} .,'’-]*$/u.test(fullName)) {
        return {
          ok: false,
          error: 'Check the highlighted field.',
          fields: { fullName: 'Use letters only — no numbers or symbols in your name.' },
        }
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) {
        return { ok: false, error: 'Check the highlighted field.', fields: { email: 'Enter a valid email address.' } }
      }
      const passwordErrors = passwordPolicyErrors(password)
      if (passwordErrors.length > 0) {
        return {
          ok: false,
          error: 'Check the highlighted field.',
          fields: { password: `Password needs: ${passwordErrors.join(', ')}.` },
        }
      }

      try {
        const result = await apiRequest<AuthResponse>('/auth/register', {
          method: 'POST',
          body: { fullName, email: clean, password },
        })
        setUser((previous) => ({
          ...mergeAccount(result.user, previous),
          name: fullName,
          email: clean,
          phone: profile.phone,
        }))
        applyPending()
        setAuthRequest(null)
        return { ok: true }
      } catch (error) {
        return { ok: false, ...authError(error) }
      }
    },
    [applyPending],
  )

  const signOut = useCallback(() => {
    syncAbortRef.current?.abort()
    syncAbortRef.current = null
    clearPublicDestinationsCache()
    clearToast()
    void authApi()
      .logout()
      .catch(() => undefined)
    setUser(null)
    setAuthReady(true)
    notify('Signed out. Your trips and saved places remain on this device.')
  }, [clearToast, notify])

  const updateUser = useCallback((patch: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev))
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        signIn,
        signUp,
        signOut,
        updateUser,
        authRequest,
        openAuth,
        closeAuth,
        syncAbortRef,
        pendingWishlistSlug,
        clearPendingWishlistSlug,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
