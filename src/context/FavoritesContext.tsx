import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { apiErrorMessage, favoritesApi, isAbortError } from '../lib/api'
import { publicDestinationIdMap } from '../lib/publicDestinations'
import { loadJSON, removeKey, saveJSON } from '../lib/storage'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

interface FavoritesValue {
  wishlist: string[]
  toggleWishlist: (slug: string) => void
  /** Set when the wishlist could not be synced with /api/favorites. */
  wishlistSyncError: string | null
  retryWishlistSync: () => void
}

const FavoritesContext = createContext<FavoritesValue | null>(null)

const WISHLIST_OPS_KEY = 'wishlistOps'
type WishlistOps = Record<string, 'add' | 'remove'>

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user, authReady, openAuth, syncAbortRef, pendingWishlistSlug, clearPendingWishlistSlug } = useAuth()
  const { notify } = useToast()
  const signedInId = user?.id

  const [wishlist, setWishlist] = useState<string[]>(() => loadJSON('wishlist', []))
  const [wishlistSyncError, setWishlistSyncError] = useState<string | null>(null)

  const wishlistRef = useRef(wishlist)
  const userIdRef = useRef(user?.id)
  const signedInRef = useRef(false)

  useEffect(() => {
    wishlistRef.current = wishlist
  }, [wishlist])

  useEffect(() => {
    userIdRef.current = user?.id
    signedInRef.current = Boolean(user)
  }, [user])

  useEffect(() => saveJSON('wishlist', wishlist), [wishlist])

  useEffect(() => {
    if (!pendingWishlistSlug) return
    setWishlist((prev) => (prev.includes(pendingWishlistSlug) ? prev : [...prev, pendingWishlistSlug]))
    clearPendingWishlistSlug()
  }, [pendingWishlistSlug, clearPendingWishlistSlug])

  const flushWishlistOps = useCallback(async (signal?: AbortSignal): Promise<boolean> => {
    const ops = loadJSON<WishlistOps>(WISHLIST_OPS_KEY, {})
    const entries = Object.entries(ops)
    if (!entries.length) return true

    const api = favoritesApi()
    let ids: Map<string, string> | null = null
    let ok = true

    for (const [slug, op] of entries) {
      if (signal?.aborted) break
      try {
        ids ??= await publicDestinationIdMap()
        const destinationId = ids.get(slug)
        if (!destinationId) {
          delete ops[slug]
          continue
        }
        if (op === 'add') await api.add(destinationId, { signal })
        else await api.remove(destinationId, { signal })
        delete ops[slug]
      } catch {
        ok = false
      }
    }

    if (Object.keys(ops).length) saveJSON(WISHLIST_OPS_KEY, ops)
    else removeKey(WISHLIST_OPS_KEY)
    return ok
  }, [])

  const syncWishlist = useCallback(async () => {
    const signal = (syncAbortRef.current ??= new AbortController()).signal
    if (!signedInRef.current || signal.aborted) return
    const sessionUser = userIdRef.current
    try {
      await flushWishlistOps(signal)
      if (signal.aborted) return
      const remote = await favoritesApi().list({ signal })
      if (signal.aborted || userIdRef.current !== sessionUser) return

      const remoteSlugs = remote.map((favorite) => favorite.destination.slug)
      const ops = loadJSON<WishlistOps>(WISHLIST_OPS_KEY, {})
      const merged = [...new Set([...wishlistRef.current, ...remoteSlugs])].filter(
        (slug) => ops[slug] !== 'remove',
      )
      wishlistRef.current = merged
      setWishlist(merged)
      setWishlistSyncError(null)

      const missing = merged.filter((slug) => !remoteSlugs.includes(slug))
      if (missing.length) {
        const api = favoritesApi()
        const ids = await publicDestinationIdMap()
        if (signal.aborted) return
        for (const slug of missing) {
          if (signal.aborted) return
          const destinationId = ids.get(slug)
          if (!destinationId) continue
          try {
            await api.add(destinationId, { signal })
          } catch {
            if (signal.aborted) return
            setWishlistSyncError('Some favourites are saved on this device only. Sync will retry.')
          }
        }
      }
    } catch (error) {
      if (signal.aborted || isAbortError(error)) return
      setWishlistSyncError(apiErrorMessage(error))
    }
  }, [flushWishlistOps, syncAbortRef])

  const retryWishlistSync = useCallback(() => {
    setWishlistSyncError(null)
    void syncWishlist()
  }, [syncWishlist])

  useEffect(() => {
    if (!signedInId || !authReady) return
    void syncWishlist()
  }, [authReady, signedInId, syncWishlist])

  useEffect(() => {
    const onOnline = () => {
      void syncWishlist()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [syncWishlist])

  const toggleWishlist = useCallback(
    (slug: string) => {
      if (!user) {
        const next = typeof window === 'undefined' ? '/explore' : window.location.pathname
        openAuth('Sign in to save destinations to your wishlist. We will keep this one ready for you.', next, slug)
        return
      }

      const saved = wishlistRef.current.includes(slug)
      const next = saved ? wishlistRef.current.filter((item) => item !== slug) : [...wishlistRef.current, slug]
      wishlistRef.current = next
      setWishlist(next)
      notify(saved ? 'Removed from your wishlist.' : 'Saved to your wishlist.')

      const ops = loadJSON<WishlistOps>(WISHLIST_OPS_KEY, {})
      ops[slug] = saved ? 'remove' : 'add'
      saveJSON(WISHLIST_OPS_KEY, ops)

      if (signedInRef.current) {
        void flushWishlistOps().then((ok) => {
          if (!ok) {
            setWishlistSyncError(
              'Wishlist changes are saved on this device. Sync will retry when the server is reachable.',
            )
          }
        })
      }
    },
    [flushWishlistOps, notify, openAuth, user],
  )

  return (
    <FavoritesContext.Provider value={{ wishlist, toggleWishlist, wishlistSyncError, retryWishlistSync }}>
      {children}
    </FavoritesContext.Provider>
  )
}

export function useFavorites(): FavoritesValue {
  const context = useContext(FavoritesContext)
  if (!context) throw new Error('useFavorites must be used within FavoritesProvider')
  return context
}
