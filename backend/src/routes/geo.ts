import { Router } from 'express'
import { z } from 'zod'

export const geoRouter = Router()

const querySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
})

/** 3 decimals ≈ 110 m — the same precision a plan draft already persists. */
const cacheKey = (lat: number, lng: number) => `${lat.toFixed(3)},${lng.toFixed(3)}`
const TTL_MS = 24 * 60 * 60 * 1000
const cache = new Map<string, { label: string; district: string; at: number }>()

/**
 * Nominatim's usage policy allows roughly one request per second. Requests are
 * spaced locally rather than fired in parallel, and a cached coordinate never
 * waits at all.
 */
let nextSlotAt = 0
async function outboundSlot(): Promise<void> {
  const now = Date.now()
  const wait = Math.max(0, nextSlotAt - now)
  nextSlotAt = Math.max(now, nextSlotAt) + 1100
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
}

/**
 * Resolve an approximated coordinate to "Neighbourhood, District". The browser
 * never calls Nominatim directly: this keeps the user's IP/coordinate pair away
 * from a third party, honours the provider's rate policy once for all clients,
 * and needs no CSP change. A name that cannot be resolved is never an error for
 * the plan — it returns `{ label: null }` and the client falls back to the
 * nearest known city.
 */
geoRouter.get('/reverse', async (req, res) => {
  const parsed = querySchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide numeric lat and lng.' })
    return
  }

  const { lat, lng } = parsed.data
  const key = cacheKey(lat, lng)
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL_MS) {
    res.json({ label: hit.label, district: hit.district, cached: true })
    return
  }

  await outboundSlot()
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse')
    url.searchParams.set('format', 'jsonv2')
    url.searchParams.set('lat', String(lat))
    url.searchParams.set('lon', String(lng))
    url.searchParams.set('zoom', '14') // neighbourhood / village level
    url.searchParams.set('addressdetails', '1')

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 6000)
    const upstream = await fetch(url, {
      headers: {
        'User-Agent': 'PathYatra/1.0 (https://pathyatra.example; contact@example.com)',
        accept: 'application/json',
      },
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (!upstream.ok) throw new Error(`nominatim ${upstream.status}`)

    const data = (await upstream.json()) as { address?: Record<string, string> }
    const address = data.address ?? {}
    const place =
      address.neighbourhood ??
      address.suburb ??
      address.quarter ??
      address.village ??
      address.town ??
      address.city ??
      address.city_district

    const district = address.state_district ?? address.district ?? address.county ?? ''
    const label =
      place && district && place !== district ? `${place}, ${district}` : place || district || ''

    if (label) cache.set(key, { label, district, at: Date.now() })
    res.json({ label: label || null, district: district || null, cached: false })
  } catch {
    res.json({ label: null, district: null, cached: false })
  }
})
