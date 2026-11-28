import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import type { Accommodation, Destination, Origin, Pace, RouteType, Transport, TravelStyle } from '../types'
import { ORIGINS } from '../data/taxonomy'
import { usePublicDestinations } from '../lib/publicDestinations'
import { reverseGeocode } from '../lib/api'
import { useApp } from '../context/AppContext'
import { generateTrip } from '../lib/itinerary'
import { DayCardSkeleton } from '../components/CardSkeletons'
import { loadPlanDraft, savePlanDraft, type PlanDraft } from '../lib/planDraft'
import { buildRouteOptions } from '../lib/route'
import { useGeolocation } from '../lib/useGeolocation'
import {
  MY_LOCATION_ID,
  MY_LOCATION_NAME,
  approximateCoordinate,
  cacheGeoLabel,
  myLocationOrigin,
  nearestOriginLabel,
  readCachedGeoLabel,
  resolveOrigin,
} from '../lib/geolocation'
import { buildCostBreakdown, VERDICT_COPY } from '../lib/pricing'
import { addDays, todayISO } from '../lib/format'
import { Pill } from '../components/ui'
import { PlannerWizard } from '../components/planner/PlannerWizard'
import { TripBasicsStep } from '../components/planner/TripBasicsStep'
import { InterestsStep, PreferencesStep } from '../components/planner/PreferencesStep'
import { RoutePickerStep } from '../components/planner/RoutePickerStep'
import { ResultStep } from '../components/planner/ResultStep'
import type { PlannerLocation } from '../components/planner/types'

const STEPS = ['Trip basics', 'Travel style', 'Interests', 'Route']

function suggestedDays(destination: Destination): number {
  // Only a starting value for the day counter: the "Suggested …" caption below
  // shows an explicit gap instead of inventing a range.
  const minDays = destination.minDays ?? 3
  const maxDays = destination.maxDays ?? Math.max(minDays, minDays + 2)
  return Math.min(maxDays, Math.max(3, minDays))
}

function suggestedBudget(
  destination: Destination,
  origin: Origin,
  transport: Transport,
  accommodation: Accommodation,
  travelers: number,
): number {
  const days = suggestedDays(destination)
  const sample = generateTrip({
    destination,
    origin,
    startDate: todayISO(),
    days,
    travelers,
    budget: 0,
    style: 'mixed',
    pace: 'balanced',
    transport,
    accommodation,
    interests: [],
    routeType: 'scenic',
  })
  return Math.max(10000, Math.round((sample.costs.group * 1.12) / 5000) * 5000)
}

/**
 * The planner page owns every answer of the four-step wizard and writes the
 * draft on each change; the step components and the wizard shell only render
 * what they are given.
 */
export function Planner() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, openAuth, notify, saveTrip, prefs } = useApp()

  // A draft restored from sessionStorage keeps a mid-wizard refresh (or the
  // sign-in round trip) from throwing the four steps of answers away.
  const savedDraft = useMemo(loadPlanDraft, [])
  const requestedDestination = params.get('destination')
  // A link to a different place starts a fresh plan; otherwise the draft wins.
  const restored =
    requestedDestination && requestedDestination !== savedDraft?.destinationSlug ? null : savedDraft
  const requestedSlug = requestedDestination ?? savedDraft?.destinationSlug ?? undefined
  // Server-created destinations live in the API catalogue.
  const { destinations: catalog } = usePublicDestinations()
  const [destinationSlug, setDestinationSlug] = useState(requestedSlug ?? '')
  const destination =
    (destinationSlug ? catalog.find((item) => item.slug === destinationSlug) : undefined) ?? catalog[0]
  // A GPS origin restored from the draft is rebuilt from its saved coordinates;
  // without them the draft falls back to the traveller's usual starting city.
  const restoredCoords =
    restored !== null &&
    restored.originId === MY_LOCATION_ID &&
    typeof restored.originLat === 'number' &&
    typeof restored.originLng === 'number' &&
    Number.isFinite(restored.originLat) &&
    Number.isFinite(restored.originLng)
      ? { lat: restored.originLat, lng: restored.originLng }
      : null
  const restoredPlace = restoredCoords
    ? readCachedGeoLabel(restoredCoords.lat, restoredCoords.lng)
    : null
  const restoredFix = restoredCoords
    ? {
        ...restoredCoords,
        label:
          restored?.originLabel && restored.originLabel !== MY_LOCATION_NAME
            ? restored.originLabel
            : (restoredPlace?.label ?? MY_LOCATION_NAME),
        district: restoredPlace?.district,
      }
    : null
  const [originId, setOriginId] = useState(
    restored?.originId === MY_LOCATION_ID && !restoredFix
      ? prefs.startPoint
      : (restored?.originId ?? prefs.startPoint),
  )
  const [myLocation, setMyLocation] = useState<PlannerLocation | null>(restoredFix)
  const [naming, setNaming] = useState(false)
  const [startDate, setStartDate] = useState(restored?.startDate ?? addDays(todayISO(), 14))
  const [days, setDays] = useState(restored?.days ?? 4)
  const [travelers, setTravelers] = useState(restored?.travelers ?? 2)
  const [budget, setBudget] = useState(restored?.budget ?? 25000)
  const [defaultsApplied, setDefaultsApplied] = useState(Boolean(restored))
  const [budgetEditing, setBudgetEditing] = useState(false)
  const [budgetDigits, setBudgetDigits] = useState(() => String(budget))
  const [style, setStyle] = useState<TravelStyle>(restored?.style ?? prefs.style)
  const [pace, setPace] = useState<Pace>(restored?.pace ?? prefs.pace)
  const [transport, setTransport] = useState<Transport>(restored?.transport ?? prefs.transport)
  const [accommodation, setAccommodation] = useState<Accommodation>(restored?.accommodation ?? prefs.accommodation)
  const [interests, setInterests] = useState<string[]>(restored?.interests ?? prefs.interests)
  const [routeType, setRouteType] = useState<RouteType>(restored?.routeType ?? 'scenic')
  const [step, setStep] = useState(restored?.step ?? 0)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { fix: geoFix, request: requestLocation, reset: resetLocation } = useGeolocation()
  const origin: Origin =
    originId === MY_LOCATION_ID && myLocation
      ? myLocationOrigin(myLocation.lat, myLocation.lng, myLocation.label, myLocation.district)
      : resolveOrigin(originId) ?? ORIGINS[0]
  const locating = geoFix.status === 'requesting'

  /**
   * One tap, one fix. The pin appears immediately under "Your location", then
   * the resolved place name swaps in; a failed lookup falls back to the nearest
   * known city instead of leaving a generic label. Coordinates stay in this
   * tab's draft, never in prefs.
   */
  const locateMe = async () => {
    const next = await requestLocation()
    if (next.status !== 'success' || typeof next.lat !== 'number' || typeof next.lng !== 'number') return
    const lat = approximateCoordinate(next.lat)
    const lng = approximateCoordinate(next.lng)
    setMyLocation({ lat, lng, label: MY_LOCATION_NAME, accuracyMeters: next.accuracyMeters })
    setOriginId(MY_LOCATION_ID)

    setNaming(true)
    const resolved = (await reverseGeocode(lat, lng)) ?? nearestOriginLabel(lat, lng)
    cacheGeoLabel(lat, lng, resolved)
    // A second tap must not have an older response overwrite its newer fix.
    setMyLocation((current) =>
      current && current.lat === lat && current.lng === lng ? { ...current, ...resolved } : current,
    )
    setNaming(false)
  }

  const chooseOrigin = (value: string) => {
    if (value !== MY_LOCATION_ID) {
      // A picked city replaces the GPS point, so no stale fix lingers in the draft.
      setMyLocation(null)
      resetLocation()
    }
    setOriginId(value)
  }

  const routes = useMemo(
    () => (destination ? buildRouteOptions(destination, origin, travelers, transport) : []),
    [destination, origin, travelers, transport],
  )
  const selectedRoute = routes.find((option) => option.type === routeType) ?? routes[0]
  const estimate = useMemo(
    () =>
      destination && selectedRoute
        ? buildCostBreakdown({
            destination,
            days,
            travelers,
            accommodation,
            route: selectedRoute,
            activitySpend: days * 900,
            budget,
          })
        : null,
    [accommodation, budget, days, destination, selectedRoute, travelers],
  )
  const verdict = estimate ? VERDICT_COPY[estimate.verdict] : VERDICT_COPY['on-track']

  useEffect(() => {
    if (!destination) return
    if (!destinationSlug) setDestinationSlug(destination.slug)
    if (!defaultsApplied) {
      setDays(suggestedDays(destination))
      const nextBudget = suggestedBudget(destination, origin, transport, accommodation, travelers)
      setBudget(nextBudget)
      setBudgetDigits(String(nextBudget))
      setDefaultsApplied(true)
    }
  }, [accommodation, defaultsApplied, destination, destinationSlug, origin, transport, travelers])

  const planDraft: PlanDraft = useMemo(
    () => ({
      destinationSlug,
      originId,
      ...(originId === MY_LOCATION_ID && myLocation
        ? {
            originLabel: myLocation.label,
            originLat: approximateCoordinate(myLocation.lat),
            originLng: approximateCoordinate(myLocation.lng),
          }
        : {}),
      startDate,
      days,
      travelers,
      budget,
      style,
      pace,
      transport,
      accommodation,
      interests,
      routeType,
      step,
    }),
    [
      accommodation,
      budget,
      days,
      destinationSlug,
      interests,
      myLocation,
      originId,
      pace,
      routeType,
      startDate,
      step,
      style,
      transport,
      travelers,
    ],
  )

  // Persist on every change: a refresh mid-wizard restores this exact state.
  useEffect(() => {
    savePlanDraft(planDraft)
  }, [planDraft])

  /** Snapshot the answers, then hand off to sign-in. Called before the modal opens. */
  const signInToSave = () => {
    savePlanDraft(planDraft)
    openAuth('Sign in to save this trip to your account.', '/plan')
  }

  const chooseDestination = (slug: string) => {
    const next = catalog.find((item) => item.slug === slug)
    if (!next) return
    setDestinationSlug(slug)
    setDays(suggestedDays(next))
    setBudget(suggestedBudget(next, origin, transport, accommodation, travelers))
    // Keep the URL in step with the wizard so a reload restores this destination
    // rather than the one the traveller originally arrived with.
    const nextParams = new URLSearchParams(params)
    if (nextParams.get('destination') !== slug) {
      nextParams.set('destination', slug)
      setParams(nextParams, { replace: true })
    }
  }

  const toggleInterest = (id: string) => {
    setInterests((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  function runGenerate() {
    if (!destination) return
    const plan = generateTrip({
      destination,
      origin,
      startDate,
      days,
      travelers,
      budget,
      style,
      pace,
      transport,
      accommodation,
      interests,
      routeType,
    })
    saveTrip(plan)
    notify('Itinerary generated. Review it, then customise anything that feels wrong.')
    navigate(`/itinerary/${plan.id}`)
  }

  const generate = () => {
    setError(null)
    if (days < 1 || days > 21) {
      setError('Choose between 1 and 21 days.')
      return
    }
    if (travelers < 1 || travelers > 20) {
      setError('Choose between 1 and 20 travellers.')
      return
    }
    if (budget < 5000) {
      setError(
        user
          ? 'A total budget under Rs. 5,000 is unlikely to cover transport, food and a bed. Increase it or try the budget planner first.'
          : 'A total budget under Rs. 5,000 is unlikely to cover transport, food and a bed. Increase it to continue.',
      )
      return
    }
    // Show the day skeletons for a beat first; the build itself is synchronous.
    setGenerating(true)
    window.setTimeout(() => {
      try {
        runGenerate()
      } finally {
        setGenerating(false)
      }
    }, 650)
  }

  if (!destination || !selectedRoute || !estimate) {
    return (
      <div className="container-page py-10">
        <DayCardSkeleton />
      </div>
    )
  }

  return (
    <div className="container-page py-10">
      <div className="max-w-3xl">
        <Pill tone="outline">
          <Sparkles size={12} /> Trip setup
        </Pill>
        <h1 className="mt-4 font-display text-[clamp(2rem,4.2vw,3.2rem)] leading-[1] tracking-tight">
          Plan your yatra.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Four short steps. We will weigh season, road time, altitude, permits, your pace and your budget — then show
          you the plan, not just a PDF.
        </p>
      </div>

      <PlannerWizard
        stepLabels={STEPS}
        step={step}
        onSelectStep={setStep}
        generating={generating}
        days={days}
        originName={origin?.name}
        onBack={() => setStep((value) => Math.max(0, value - 1))}
        onContinue={() => setStep((value) => value + 1)}
        onGenerate={generate}
        aside={
          <ResultStep
            destination={destination}
            estimate={estimate}
            verdict={verdict}
            selectedRoute={selectedRoute}
            days={days}
            startDate={startDate}
            travelers={travelers}
            interestCount={interests.length}
            user={user}
            onSignInToSave={signInToSave}
          />
        }
      >
        {step === 0 ? (
          <TripBasicsStep
            catalog={catalog}
            destination={destination}
            destinationSlug={destinationSlug}
            onSelectDestination={chooseDestination}
            originId={originId}
            onSelectOrigin={chooseOrigin}
            myLocation={myLocation}
            naming={naming}
            locating={locating}
            locationConfirmed={geoFix.status === 'success'}
            geoErrorMessage={geoFix.status === 'error' ? (geoFix.errorMessage ?? null) : null}
            onLocateMe={() => void locateMe()}
            startDate={startDate}
            onStartDateChange={setStartDate}
            days={days}
            onDaysChange={setDays}
            travelers={travelers}
            onTravelersChange={setTravelers}
            budget={budget}
            budgetEditing={budgetEditing}
            budgetDigits={budgetDigits}
            onBudgetFocus={() => {
              setBudgetEditing(true)
              setBudgetDigits(String(budget))
            }}
            onBudgetChange={(digits) => {
              setBudgetDigits(digits)
              setBudget(Number(digits) || 0)
            }}
            onBudgetBlur={() => setBudgetEditing(false)}
            estimateGroup={estimate.group}
          />
        ) : null}
        {step === 1 ? (
          <PreferencesStep
            style={style}
            onStyleChange={setStyle}
            pace={pace}
            onPaceChange={setPace}
            transport={transport}
            onTransportChange={setTransport}
            accommodation={accommodation}
            onAccommodationChange={setAccommodation}
          />
        ) : null}
        {step === 2 ? <InterestsStep interests={interests} onToggleInterest={toggleInterest} /> : null}
        {step === 3 ? (
          <RoutePickerStep
            routes={routes}
            routeType={routeType}
            onRouteTypeChange={setRouteType}
            origin={origin}
            destination={destination}
            travelers={travelers}
            error={error}
          />
        ) : null}
      </PlannerWizard>
    </div>
  )
}
