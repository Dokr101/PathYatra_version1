import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { PlanStage, TripPlan } from '../types'
import { ApiRequestError, isAbortError, itinerariesApi, type ApiItinerary } from '../lib/api'
import { loadJSON, removeKey, saveJSON } from '../lib/storage'
import { mergeRemoteTrips, planToItineraryBody } from '../lib/tripSync'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

interface TripValue {
  trips: TripPlan[]
  /** True while account trips are being pulled and merged after sign-in. */
  tripsSyncing: boolean
  saveTrip: (plan: TripPlan) => void
  updateTrip: (plan: TripPlan) => void
  deleteTrip: (id: string) => void
  duplicateTrip: (id: string) => void
  setTripStatus: (id: string, status: PlanStage) => void
}

const TripContext = createContext<TripValue | null>(null)

const DELETED_TRIPS_KEY = 'deletedTrips'

function queueServerDelete(serverId: string) {
  const current = loadJSON<string[]>(DELETED_TRIPS_KEY, [])
  if (!current.includes(serverId)) saveJSON(DELETED_TRIPS_KEY, [...current, serverId])
}

export function TripProvider({ children }: { children: ReactNode }) {
  const { user, authReady, syncAbortRef } = useAuth()
  const { notify } = useToast()
  const signedInId = user?.id

  const [trips, setTrips] = useState<TripPlan[]>(() => loadJSON('trips', []))
  const [tripsSyncing, setTripsSyncing] = useState(false)

  const tripsRef = useRef(trips)
  const userIdRef = useRef(user?.id)
  const signedInRef = useRef(false)

  useEffect(() => {
    tripsRef.current = trips
  }, [trips])

  useEffect(() => {
    userIdRef.current = user?.id
    signedInRef.current = Boolean(user)
  }, [user])

  useEffect(() => saveJSON('trips', trips), [trips])

  const commitTrips = useCallback((updater: (prev: TripPlan[]) => TripPlan[]) => {
    const next = updater(tripsRef.current)
    tripsRef.current = next
    setTrips(next)
  }, [])

  const patchTrip = useCallback(
    (id: string, patch: Partial<TripPlan>) => {
      commitTrips((prev) => prev.map((trip) => (trip.id === id ? { ...trip, ...patch } : trip)))
    },
    [commitTrips],
  )

  const pushPlan = useCallback(
    async (plan: TripPlan, signal?: AbortSignal) => {
      const owner = userIdRef.current
      if (!signedInRef.current || signal?.aborted || (plan.ownerId && owner && plan.ownerId !== owner)) {
        patchTrip(plan.id, { syncState: 'local' })
        return
      }

      patchTrip(plan.id, { syncState: 'syncing' })
      const api = itinerariesApi()
      try {
        const body = planToItineraryBody(plan)
        const saved = plan.serverId
          ? await api.update(plan.serverId, body, { signal })
          : await api.create(body, { signal })
        if (signal?.aborted) return
        patchTrip(plan.id, { serverId: saved.id, ownerId: owner, syncState: 'synced' })
      } catch {
        if (signal?.aborted) return
        patchTrip(plan.id, { syncState: 'error' })
      }
    },
    [patchTrip],
  )

  const saveTrip = useCallback(
    (plan: TripPlan) => {
      const next: TripPlan = {
        ...plan,
        ownerId: plan.ownerId ?? userIdRef.current,
        syncState: plan.syncState ?? 'local',
      }
      commitTrips((prev) =>
        prev.some((trip) => trip.id === next.id)
          ? prev.map((trip) => (trip.id === next.id ? next : trip))
          : [next, ...prev],
      )
      void pushPlan(next)
    },
    [commitTrips, pushPlan],
  )

  const updateTrip = useCallback(
    (plan: TripPlan) => {
      commitTrips((prev) => prev.map((trip) => (trip.id === plan.id ? plan : trip)))
      void pushPlan(plan)
    },
    [commitTrips, pushPlan],
  )

  const deleteTrip = useCallback(
    (id: string) => {
      const target = tripsRef.current.find((trip) => trip.id === id)
      commitTrips((prev) => prev.filter((trip) => trip.id !== id))
      notify('Itinerary deleted.')

      const serverId = target?.serverId
      if (!serverId) return
      if (!signedInRef.current) {
        queueServerDelete(serverId)
        return
      }
      itinerariesApi()
        .remove(serverId)
        .catch((error: unknown) => {
          if (!(error instanceof ApiRequestError && error.status === 404)) queueServerDelete(serverId)
        })
    },
    [commitTrips, notify],
  )

  const duplicateTrip = useCallback(
    (id: string) => {
      const source = tripsRef.current.find((trip) => trip.id === id)
      if (!source) return
      const copy: TripPlan = {
        ...source,
        id: `trip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        status: 'draft',
        title: `${source.title} (copy)`,
        serverId: undefined,
        syncState: 'local',
        ownerId: userIdRef.current,
      }
      commitTrips((prev) => [copy, ...prev])
      notify('Itinerary duplicated as a draft.')
      void pushPlan(copy)
    },
    [commitTrips, notify, pushPlan],
  )

  const setTripStatus = useCallback(
    (id: string, status: PlanStage) => {
      const current = tripsRef.current.find((trip) => trip.id === id)
      commitTrips((prev) => prev.map((trip) => (trip.id === id ? { ...trip, status } : trip)))
      notify(
        status === 'completed'
          ? 'Trip marked completed. It is now in your travel history.'
          : status === 'upcoming'
            ? 'Trip confirmed. You will find it under Upcoming.'
            : 'Moved back to drafts.',
      )
      if (current) void pushPlan({ ...current, status })
    },
    [commitTrips, notify, pushPlan],
  )

  const flushDeletedTrips = useCallback(async () => {
    const ids = loadJSON<string[]>(DELETED_TRIPS_KEY, [])
    if (!ids.length) return
    const pending: string[] = []
    for (const serverId of ids) {
      try {
        await itinerariesApi().remove(serverId)
      } catch (error) {
        if (!(error instanceof ApiRequestError && error.status === 404)) pending.push(serverId)
      }
    }
    if (pending.length) saveJSON(DELETED_TRIPS_KEY, pending)
    else removeKey(DELETED_TRIPS_KEY)
  }, [])

  const syncTrips = useCallback(async () => {
    const signal = (syncAbortRef.current ??= new AbortController()).signal
    if (!signedInRef.current || signal.aborted) return
    const sessionUser = userIdRef.current
    const api = itinerariesApi()
    const ownsTrip = (trip: TripPlan) =>
      !trip.ownerId || !userIdRef.current || trip.ownerId === userIdRef.current

    for (const trip of tripsRef.current.filter((entry) => entry.syncState !== 'synced' && ownsTrip(entry))) {
      if (signal.aborted || userIdRef.current !== sessionUser) return
      await pushPlan(trip, signal)
    }

    if (signal.aborted) return
    await flushDeletedTrips()
    if (signal.aborted) return

    let remote: ApiItinerary[]
    try {
      remote = await api.list({ signal })
    } catch (error) {
      if (isAbortError(error)) return
      return
    }
    if (signal.aborted || userIdRef.current !== sessionUser) return

    tripsRef.current = mergeRemoteTrips(tripsRef.current, remote, userIdRef.current)
    setTrips(tripsRef.current)
  }, [flushDeletedTrips, pushPlan, syncAbortRef])

  useEffect(() => {
    if (!signedInId || !authReady) return
    setTripsSyncing(true)
    void syncTrips().finally(() => setTripsSyncing(false))
  }, [authReady, signedInId, syncTrips])

  useEffect(() => {
    const onOnline = () => {
      void syncTrips()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [syncTrips])

  return (
    <TripContext.Provider
      value={{
        trips,
        tripsSyncing,
        saveTrip,
        updateTrip,
        deleteTrip,
        duplicateTrip,
        setTripStatus,
      }}
    >
      {children}
    </TripContext.Provider>
  )
}

export function useTrips(): TripValue {
  const context = useContext(TripContext)
  if (!context) throw new Error('useTrips must be used within TripProvider')
  return context
}
