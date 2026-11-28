import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  Accommodation,
  Pace,
  Review,
  Transport,
  TravelStyle,
  TripExpense,
} from '../types'
import { SEED_REVIEWS } from '../data/content'
import {
  apiErrorMessage,
  ApiRequestError,
  isAbortError,
  reviewsApi,
} from '../lib/api'
import { publicDestinationIdMap } from '../lib/publicDestinations'
import { loadJSON, saveJSON } from '../lib/storage'
import { AuthProvider, useAuth } from './AuthContext'
import { FavoritesProvider, useFavorites } from './FavoritesContext'
import { ToastProvider, useToast } from './ToastContext'
import { TripProvider, useTrips } from './TripContext'

export type { User, AuthRequest } from './AuthContext'
export { useAuth } from './AuthContext'
export { useFavorites } from './FavoritesContext'
export { useTrips } from './TripContext'
export { useToast } from './ToastContext'

export interface ProfilePrefs {
  style: TravelStyle
  pace: Pace
  transport: Transport
  accommodation: Accommodation
  interests: string[]
  startPoint: string
}

export type ReviewInput = Omit<
  Review,
  'id' | 'helpful' | 'verified' | 'status' | 'serverId' | 'syncState'
>

interface PreferencesAndReviewsValue {
  reviews: Review[]
  /** This traveller's own submissions, newest first (pending or published). */
  myReviews: Review[]
  submitReview: (review: ReviewInput) => Promise<{ ok: boolean; error?: string }>
  reviewSyncError: string | null
  retryReviewsSync: () => void
  voteHelpful: (id: string) => void
  votedReviews: string[]
  compare: string[]
  toggleCompare: (slug: string) => void
  clearCompare: () => void
  prefs: ProfilePrefs
  setPrefs: (patch: Partial<ProfilePrefs>) => void
  checklist: Record<string, string[]>
  toggleChecklist: (tripId: string, item: string) => void
  expenses: Record<string, TripExpense[]>
  addExpense: (tripId: string, expense: Omit<TripExpense, 'id'>) => void
  removeExpense: (tripId: string, expenseId: string) => void
}

const AppPrefsContext = createContext<PreferencesAndReviewsValue | null>(null)

const DEFAULT_PREFS: ProfilePrefs = {
  style: 'mixed',
  pace: 'balanced',
  transport: 'mixed',
  accommodation: 'mid',
  interests: ['viewpoints', 'food', 'culture'],
  startPoint: 'kathmandu',
}

function AppPreferencesProvider({ children }: { children: ReactNode }) {
  const { user, authReady, openAuth, syncAbortRef } = useAuth()
  const { notify } = useToast()
  const signedInId = user?.id

  const [reviewSyncError, setReviewSyncError] = useState<string | null>(null)
  const [userReviews, setUserReviews] = useState<Review[]>(() => loadJSON('reviews', []))
  const [votedReviews, setVotedReviews] = useState<string[]>(() => loadJSON('votes', []))
  const [compare, setCompare] = useState<string[]>(() => loadJSON('compare', []))
  const [prefs, setPrefsState] = useState<ProfilePrefs>(() => loadJSON('prefs', DEFAULT_PREFS))
  const [checklist, setChecklist] = useState<Record<string, string[]>>(() => loadJSON('checklist', {}))
  const [expenses, setExpenses] = useState<Record<string, TripExpense[]>>(() => loadJSON('expenses', {}))

  const signedInRef = useRef(false)
  const userReviewsRef = useRef(userReviews)

  useEffect(() => {
    userReviewsRef.current = userReviews
  }, [userReviews])

  useEffect(() => {
    signedInRef.current = Boolean(user)
  }, [user])

  useEffect(() => saveJSON('reviews', userReviews), [userReviews])
  useEffect(() => saveJSON('votes', votedReviews), [votedReviews])
  useEffect(() => saveJSON('compare', compare), [compare])
  useEffect(() => saveJSON('prefs', prefs), [prefs])
  useEffect(() => saveJSON('checklist', checklist), [checklist])
  useEffect(() => saveJSON('expenses', expenses), [expenses])

  const reviews = useMemo(() => [...userReviews, ...SEED_REVIEWS], [userReviews])

  const pushReview = useCallback(async (review: Review, signal?: AbortSignal) => {
    if (!signedInRef.current || signal?.aborted) return
    try {
      const ids = await publicDestinationIdMap()
      if (signal?.aborted) return
      const destinationId = ids.get(review.destinationSlug)
      if (!destinationId) {
        throw new ApiRequestError(400, 'This destination is not published on the server yet.')
      }
      const created = await reviewsApi().create(
        {
          destinationId,
          rating: review.rating,
          comment: review.text,
          travelDate: review.date,
        },
        { signal },
      )
      if (signal?.aborted) return
      setUserReviews((prev) =>
        prev.map((entry) =>
          entry.id === review.id
            ? { ...entry, id: created.id, serverId: created.id, status: 'pending', syncState: 'synced' }
            : entry,
        ),
      )
      setReviewSyncError(null)
    } catch (error) {
      if (signal?.aborted || isAbortError(error)) return
      setUserReviews((prev) =>
        prev.map((entry) => (entry.id === review.id ? { ...entry, syncState: 'error' } : entry)),
      )
      setReviewSyncError(apiErrorMessage(error))
    }
  }, [])

  const submitReview = useCallback(
    async (input: ReviewInput) => {
      const draft: Review = {
        ...input,
        id: `review_${Date.now().toString(36)}`,
        helpful: 0,
        verified: false,
        status: 'pending',
        syncState: 'local',
      }
      setUserReviews((prev) => [draft, ...prev])

      if (!signedInRef.current) {
        notify('Review saved on this device. Sign in to publish it to the community.')
        return { ok: true }
      }

      await pushReview(draft, syncAbortRef.current?.signal)
      notify('Review submitted. It stays private until a moderator approves it.')
      return { ok: true }
    },
    [notify, pushReview, syncAbortRef],
  )

  const retryReviewsSync = useCallback(() => {
    const signal = (syncAbortRef.current ??= new AbortController()).signal
    if (!signedInRef.current || signal.aborted) return
    setReviewSyncError(null)
    for (const review of userReviewsRef.current.filter((entry) => entry.syncState !== 'synced')) {
      void pushReview(review, signal)
    }
  }, [pushReview, syncAbortRef])

  useEffect(() => {
    if (!signedInId || !authReady) return
    retryReviewsSync()
  }, [authReady, retryReviewsSync, signedInId])

  useEffect(() => {
    const onOnline = () => {
      retryReviewsSync()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [retryReviewsSync])

  const voteHelpful = useCallback(
    (id: string) => {
      if (!user) {
        openAuth('Sign in to vote on community reviews.')
        return
      }
      setVotedReviews((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
    },
    [openAuth, user],
  )

  const toggleCompare = useCallback(
    (slug: string) => {
      setCompare((prev) => {
        if (prev.includes(slug)) return prev.filter((item) => item !== slug)
        if (prev.length >= 3) {
          notify('You can compare up to three destinations. Remove one first.')
          return prev
        }
        return [...prev, slug]
      })
    },
    [notify],
  )

  const clearCompare = useCallback(() => setCompare([]), [])

  const setPrefs = useCallback((patch: Partial<ProfilePrefs>) => {
    setPrefsState((prev) => ({ ...prev, ...patch }))
  }, [])

  const toggleChecklist = useCallback((tripId: string, item: string) => {
    setChecklist((prev) => {
      const current = prev[tripId] ?? []
      const next = current.includes(item) ? current.filter((entry) => entry !== item) : [...current, item]
      return { ...prev, [tripId]: next }
    })
  }, [])

  const addExpense = useCallback((tripId: string, expense: Omit<TripExpense, 'id'>) => {
    setExpenses((prev) => ({
      ...prev,
      [tripId]: [...(prev[tripId] ?? []), { ...expense, id: `exp_${Date.now().toString(36)}` }],
    }))
  }, [])

  const removeExpense = useCallback((tripId: string, expenseId: string) => {
    setExpenses((prev) => ({
      ...prev,
      [tripId]: (prev[tripId] ?? []).filter((expense) => expense.id !== expenseId),
    }))
  }, [])

  return (
    <AppPrefsContext.Provider
      value={{
        reviews,
        myReviews: userReviews,
        submitReview,
        reviewSyncError,
        retryReviewsSync,
        voteHelpful,
        votedReviews,
        compare,
        toggleCompare,
        clearCompare,
        prefs,
        setPrefs,
        checklist,
        toggleChecklist,
        expenses,
        addExpense,
        removeExpense,
      }}
    >
      {children}
    </AppPrefsContext.Provider>
  )
}

export function AppProvider({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <FavoritesProvider>
          <TripProvider>
            <AppPreferencesProvider>{children}</AppPreferencesProvider>
          </TripProvider>
        </FavoritesProvider>
      </AuthProvider>
    </ToastProvider>
  )
}

export function useApp() {
  const auth = useAuth()
  const favorites = useFavorites()
  const trips = useTrips()
  const toast = useToast()
  const prefs = useContext(AppPrefsContext)
  if (!prefs) throw new Error('useApp must be used within AppProvider')
  return {
    ...auth,
    ...favorites,
    ...trips,
    ...toast,
    ...prefs,
  }
}
