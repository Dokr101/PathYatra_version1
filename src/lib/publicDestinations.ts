import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Category, Difficulty, Destination, SceneKind } from '../types'
import { CATEGORY_MAP } from '../data/taxonomy'
import { apiRequest, isAbortError } from './api'

interface ApiTravelInfo {
  id: string
  title: string
  category: string | null
  content: string
  sourceName: string | null
  sourceUrl: string | null
  lastVerifiedAt: string | null
  validFrom: string | null
  validUntil: string | null
  statusLabel: 'VERIFIED' | 'ESTIMATE' | 'GENERAL_GUIDANCE'
}

interface ApiPlace {
  id: string
  name: string
  type: 'HOTEL' | 'RESTAURANT'
  description: string | null
  address: string | null
  phone: string | null
  website: string | null
  priceRange: string | null
}

export interface ApiDestination {
  id: string
  name: string
  slug: string
  province: string | null
  district: string | null
  shortDescription: string | null
  overview: string | null
  highlights: string | null
  localFood: string | null
  travelEssentials: string | null
  bestSeason: string | null
  recommendedDurationDays: number | null
  difficultyLevel: string
  costPerPersonPerDay: number | null
  latitude: number | null
  longitude: number | null
  imagePath: string | null
  status: string
  coverImageUrl: string | null
  category: { id: string; name: string; slug: string }
  images: { id: string; url: string; isCover: boolean; altText: string | null }[]
  activities: { id: string; name: string; type: string }[]
  places: ApiPlace[]
  travelInfo: ApiTravelInfo[]
  reviewCount: number
  averageRating: number | null
}

const CATEGORY_SLUGS: Category[] = ['adventure', 'sacred', 'lakes', 'wildlife']

const SCENES: Record<Category, { kind: SceneKind; sky: 'dawn' | 'clear' | 'dusk' | 'night' | 'alpine' }> = {
  adventure: { kind: 'peaks', sky: 'alpine' },
  sacred: { kind: 'temple', sky: 'dawn' },
  lakes: { kind: 'lake', sky: 'clear' },
  wildlife: { kind: 'jungle', sky: 'dawn' },
}

function categoryFromSlug(slug: string): Category {
  return CATEGORY_SLUGS.includes(slug as Category) ? (slug as Category) : 'adventure'
}

function lines(value: string | null): string[] {
  if (!value) return []
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function paragraphs(value: string | null): string[] {
  if (!value) return []
  return value
    .split(/\n{2,}/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

function difficulty(value: string): Difficulty {
  const clean = value.toLowerCase()
  if (clean === 'moderate') return 'Moderate'
  if (clean === 'challenging') return 'Challenging'
  if (clean === 'difficult') return 'Difficult'
  return 'Easy'
}

function hashSeed(slug: string): number {
  let hash = 0
  for (let index = 0; index < slug.length; index += 1) {
    hash = (hash * 31 + slug.charCodeAt(index)) % 997
  }
  return hash
}

const MONTH_NAMES: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
}

export function parseBestMonths(bestSeason: string | null | undefined): number[] {
  if (!bestSeason) return []
  const lower = bestSeason.toLowerCase()
  if (lower.includes('all year') || lower.includes('year-round') || lower.includes('year round')) {
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  }
  const months = new Set<number>()
  for (const part of lower.split(/[,;&]+/)) {
    const tokens = part
      .split(/[–—-]+|\bto\b/)
      .map((t) => MONTH_NAMES[t.trim().replace(/[^a-z]/g, '')])
      .filter((n): n is number => typeof n === 'number')
    if (tokens.length === 1) {
      months.add(tokens[0])
    } else if (tokens.length >= 2) {
      let cur = tokens[0]
      const end = tokens[1]
      for (let i = 0; i < 12; i += 1) {
        months.add(cur)
        if (cur === end) break
        cur = (cur % 12) + 1
      }
    }
  }
  return Array.from(months).sort((a, b) => a - b)
}

/** Concise 3-destination showcase used on the landing page to avoid grid clutter. */
export const FEATURED_SLUGS = ['pokhara', 'upper-mustang', 'rara-lake']

export const POPULAR_SLUGS = [
  'everest-base-camp',
  'pokhara',
  'kathmandu-heritage',
  'chitwan',
  'annapurna-circuit',
  'lumbini',
  'rara-lake',
  'bhaktapur',
]

export function searchDestinationsFromList(destinations: Destination[], query: string): Destination[] {
  const q = query.trim().toLowerCase()
  if (!q) return destinations
  return destinations.filter((d) => {
    const haystack = [
      d.name,
      d.district,
      d.province,
      d.tagline,
      d.summary,
      CATEGORY_MAP[d.category]?.label ?? '',
      ...d.activities,
      ...d.highlights,
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(q)
  })
}

export function destinationsInSeasonFromList(destinations: Destination[], month: number): Destination[] {
  return destinations.filter((d) => d.bestMonths.includes(month))
}

/**
 * Maps an API destination onto the frontend Destination shape.
 *
 * A destination with missing optional fields keeps them undefined (cost,
 * coordinates, suggested stay, season) rather than inventing defaults.
 */
export function toDestination(api: ApiDestination): Destination {
  const category = categoryFromSlug(api.category.slug)
  const scene = { ...SCENES[category], seed: hashSeed(api.slug) }
  const minDays = api.recommendedDurationDays ?? undefined
  const maxDays = minDays === undefined ? undefined : minDays + 1
  const uploaded = api.images.find((image) => image.isCover)?.url ?? null

  return {
    hiddenGem: false,
    enRoute: [],
    nearby: [],
    history: '',
    permit: undefined,
    altitude: undefined,
    bestMonths: parseBestMonths(api.bestSeason),
    name: api.name,
    slug: api.slug,
    province: api.province ?? '',
    district: api.district ?? '',
    category,
    tagline: api.shortDescription ?? '',
    summary: api.shortDescription ?? '',
    overview: paragraphs(api.overview),
    highlights: lines(api.highlights),
    activities: api.activities.map((activity) => activity.name),
    food: lines(api.localFood),
    essentials: lines(api.travelEssentials),
    difficulty: difficulty(api.difficultyLevel),
    minDays,
    maxDays,
    costPerDay: api.costPerPersonPerDay ?? undefined,
    lat: api.latitude ?? undefined,
    lng: api.longitude ?? undefined,
    scene,
    uploadedCoverUrl: uploaded,
    fallbackImageUrl: api.imagePath || api.coverImageUrl,
    travelInfo: api.travelInfo.map((info) => ({
      id: info.id,
      title: info.title,
      category: info.category,
      content: info.content,
      sourceName: info.sourceName,
      sourceUrl: info.sourceUrl,
      lastVerifiedAt: info.lastVerifiedAt,
      validFrom: info.validFrom,
      validUntil: info.validUntil,
      statusLabel: info.statusLabel,
    })),
    places: api.places,
    apiId: api.id,
    reviewCount: api.reviewCount,
    averageRating: api.averageRating,
  }
}

/** slug → server destination id, using the destination list the app already caches. */
export async function publicDestinationIdMap(): Promise<Map<string, string>> {
  const destinations = await fetchDestinations()
  const map = new Map<string, string>()
  for (const destination of destinations) {
    if (destination.apiId) map.set(destination.slug, destination.apiId)
  }
  return map
}

/** One page as the API returns it; `pageSize` is capped at 100 server-side. */
interface ApiDestinationPage {
  items: ApiDestination[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

const CATALOGUE_PAGE_SIZE = 100
/** The browse screen filters client-side, so it needs the catalogue in memory. */
const MAX_CATALOGUE_PAGES = 5

let cache: Destination[] | null = null
let pending: Promise<Destination[]> | null = null
/** Aborts a cache-level refetch (retry/clear), never an individual consumer. */
let cacheController: AbortController | null = null

async function fetchDestinations(): Promise<Destination[]> {
  if (cache) return cache
  if (!pending) {
    cacheController = new AbortController()
    const signal = cacheController.signal
    pending = (async () => {
      const first = await apiRequest<ApiDestinationPage>(
        `/destinations?page=1&pageSize=${CATALOGUE_PAGE_SIZE}`,
        { signal },
      )
      const items = [...first.items]
      const lastPage = Math.min(first.totalPages, MAX_CATALOGUE_PAGES)
      for (let page = 2; page <= lastPage; page += 1) {
        const next = await apiRequest<ApiDestinationPage>(
          `/destinations?page=${page}&pageSize=${CATALOGUE_PAGE_SIZE}`,
          { signal },
        )
        items.push(...next.items)
      }
      cache = items.map(toDestination)
      return cache
    })().catch((error: unknown) => {
      pending = null
      throw error
    })
  }
  return pending
}

export function clearPublicDestinationsCache() {
  cache = null
  cacheController?.abort()
  cacheController = null
  pending = null
}

/**
 * Live published destinations from the API.
 */
export function usePublicDestinations() {
  const [destinations, setDestinations] = useState<Destination[]>(() => cache ?? [])
  const [loading, setLoading] = useState(!cache)
  const [error, setError] = useState<string | null>(null)
  const [requestNumber, setRequestNumber] = useState(0)

  const retry = useCallback(() => {
    clearPublicDestinationsCache()
    setError(null)
    setLoading(true)
    setRequestNumber((previous) => previous + 1)
  }, [])

  useEffect(() => {
    if (cache) {
      setDestinations(cache)
      setLoading(false)
      return
    }
    let active = true
    // The shared promise is not tied to this component: a quick unmount (or
    // StrictMode's double mount) must not abort the catalogue for everyone else.
    fetchDestinations()
      .then((items) => {
        if (active) {
          setDestinations(items)
          setError(null)
        }
      })
      .catch((cause: unknown) => {
        if (!active || isAbortError(cause)) return
        setError(
          cause instanceof Error
            ? cause.message
            : 'The live destination service returned an unexpected response.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [requestNumber])

  return { destinations, loading, error, retry }
}

/**
 * One destination by slug from the merged live catalogue. Admin-created
 * destinations exist only on the server, so pages must not resolve a trip's
 * slug through the bundled list alone.
 */
export function useDestinationBySlug(slug?: string): Destination | undefined {
  const { destinations } = usePublicDestinations()
  return useMemo(
    () => (slug ? destinations.find((item) => item.slug === slug) : undefined),
    [destinations, slug],
  )
}
