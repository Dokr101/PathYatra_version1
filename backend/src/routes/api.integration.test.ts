import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import type { AddressInfo } from 'node:net'
import bcrypt from 'bcrypt'
// Must stay first: it points Prisma at the temp database before the client exists.
import { removeTestDatabase } from '../lib/__tests__/test-db.js'

/**
 * HTTP-level integration tests for the public API.
 *
 * Each test drives the real Express routers and the real Prisma schema against a
 * freshly migrated temp database, so the checks cover the whole request path —
 * validation, auth, serialisation and status codes — rather than a handler in
 * isolation. No Cloudinary, no external network.
 */

const express = (await import('express')).default
const { authRouter } = await import('./auth.js')
const { destinationsRouter } = await import('./destinations.js')
const { itinerariesRouter } = await import('./itineraries.js')
const { errorHandler, notFoundHandler } = await import('../lib/api-error.js')
const { prisma } = await import('../lib/prisma.js')
const { signToken } = await import('../lib/jwt.js')
const { installDecimalJson } = await import('../lib/decimal-json.js')

const EMAIL = 'trekker@example.com'
const PASSWORD = 'Test#Passw0rd'

let server: ReturnType<ReturnType<typeof express>['listen']>
let baseUrl = ''
let publishedSlug = ''
let draftSlug = ''
let userId = ''
let token = ''

before(async () => {
  // Same money handling as src/server.ts: Decimal leaves the API as a number.
  installDecimalJson()

  const app = express()
  app.use(express.json())
  app.use('/api/auth', authRouter)
  app.use('/api/destinations', destinationsRouter)
  app.use('/api/itineraries', itinerariesRouter)
  app.use(notFoundHandler)
  app.use(errorHandler)

  server = app.listen(0)
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  const category = await prisma.category.create({
    data: { name: 'Adventure', slug: 'test-adventure' },
  })
  const published = await prisma.destination.create({
    data: {
      categoryId: category.id,
      name: 'Test Peak',
      slug: 'test-peak',
      province: 'Bagmati',
      district: 'Test',
      status: 'PUBLISHED',
      recommendedDurationDays: 3,
      costPerPersonPerDay: 5000,
      latitude: 27.7,
      longitude: 85.3,
    },
  })
  const draft = await prisma.destination.create({
    data: {
      categoryId: category.id,
      name: 'Hidden Draft',
      slug: 'hidden-draft',
      status: 'DRAFT',
    },
  })
  publishedSlug = published.slug
  draftSlug = draft.slug

  const user = await prisma.user.create({
    data: {
      fullName: 'Test Trekker',
      email: EMAIL,
      passwordHash: await bcrypt.hash(PASSWORD, 10),
    },
  })
  userId = user.id
  token = signToken(user.id, user.tokenVersion)
})

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
  await prisma.$disconnect()
  removeTestDatabase()
})

function request(path: string, init: RequestInit = {}) {
  return fetch(`${baseUrl}${path}`, init)
}

function postJson(path: string, body: unknown, headers: Record<string, string> = {}) {
  return request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

/* ---------------------------------- auth --------------------------------- */

test('POST /api/auth/login signs in and sets an HttpOnly session cookie', async () => {
  const response = await postJson('/api/auth/login', { email: EMAIL, password: PASSWORD })
  assert.equal(response.status, 200)

  const body = (await response.json()) as { user: { id: string; email: string; fullName: string } }
  assert.equal(body.user.id, userId)
  assert.equal(body.user.email, EMAIL)
  assert.equal(body.user.fullName, 'Test Trekker')

  // The token must be delivered as a cookie and never in the JSON body.
  assert.equal('token' in body, false)
  const cookie = response.headers.get('set-cookie') ?? ''
  assert.match(cookie, /pathyatra_session=/)
  assert.match(cookie, /HttpOnly/i)
  assert.match(cookie, /SameSite=Strict/i)
})

test('POST /api/auth/login rejects a wrong password and an unknown email identically', async () => {
  const wrongPassword = await postJson('/api/auth/login', { email: EMAIL, password: 'Wrong#Passw0rd' })
  const unknownEmail = await postJson('/api/auth/login', {
    email: 'nobody@example.com',
    password: PASSWORD,
  })

  assert.equal(wrongPassword.status, 401)
  assert.equal(unknownEmail.status, 401)
  assert.deepEqual(await wrongPassword.json(), await unknownEmail.json())
})

test('POST /api/auth/login rejects a malformed body with field errors', async () => {
  const response = await postJson('/api/auth/login', { email: 'not-an-email', password: '' })
  assert.equal(response.status, 400)

  const body = (await response.json()) as { error: string; fields: Record<string, string> }
  assert.equal(body.error, 'Validation failed')
  assert.ok(body.fields.email)
  assert.ok(body.fields.password)
})

/* ------------------------------ destinations ----------------------------- */

test('GET /api/destinations lists published destinations only', async () => {
  const response = await request('/api/destinations')
  assert.equal(response.status, 200)

  const body = (await response.json()) as {
    items: { slug: string; status: string; name: string }[]
    total: number
    pageSize: number
  }
  assert.deepEqual(
    body.items.map((item) => item.slug),
    [publishedSlug],
  )
  assert.equal(body.total, 1)
  assert.equal(body.items[0].status, 'PUBLISHED')
})

test('GET /api/destinations filters by q and caps pageSize', async () => {
  const hit = await request('/api/destinations?q=Test%20Peak')
  const hitBody = (await hit.json()) as { items: { slug: string }[] }
  assert.deepEqual(
    hitBody.items.map((item) => item.slug),
    [publishedSlug],
  )

  // The draft matches the search text but must stay hidden.
  const draftMatch = await request('/api/destinations?q=Hidden')
  assert.equal(((await draftMatch.json()) as { total: number }).total, 0)

  const capped = await request('/api/destinations?pageSize=1000')
  const cappedBody = (await capped.json()) as { pageSize: number }
  assert.ok(cappedBody.pageSize <= 100, `pageSize was ${cappedBody.pageSize}`)
})

test('GET /api/destinations/:slug returns 404 for drafts and unknown slugs', async () => {
  const published = await request(`/api/destinations/${publishedSlug}`)
  assert.equal(published.status, 200)
  assert.equal(((await published.json()) as { slug: string }).slug, publishedSlug)

  assert.equal((await request(`/api/destinations/${draftSlug}`)).status, 404)
  assert.equal((await request('/api/destinations/no-such-place')).status, 404)
})

/* ------------------------------- itineraries ----------------------------- */

test('GET /api/itineraries requires a session', async () => {
  const response = await request('/api/itineraries')
  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: 'Authentication required' })
})

test('itineraries round-trip: create, list, then reject an unknown destination', async () => {
  const auth = { authorization: `Bearer ${token}` }

  const created = await postJson(
    '/api/itineraries',
    {
      destinationSlug: publishedSlug,
      title: 'Test Peak in three days',
      startingPoint: 'Kathmandu',
      numTravelers: 2,
      totalBudget: 24000,
      days: [
        {
          dayNumber: 1,
          notes: 'Arrive and acclimatise',
          stops: [{ timeSlot: '09:00', title: 'Trailhead', estimatedCost: 500 }],
        },
      ],
    },
    auth,
  )
  assert.equal(created.status, 201)

  const itinerary = (await created.json()) as {
    id: string
    title: string
    status: string
    numTravelers: number
    totalBudget: number
    days: { dayNumber: number; stops: { title: string }[] }[]
  }
  assert.equal(itinerary.title, 'Test Peak in three days')
  // The create-schema defaults apply on this path (B-01).
  assert.equal(itinerary.status, 'DRAFT')
  assert.equal(itinerary.numTravelers, 2)
  assert.equal(itinerary.totalBudget, 24000)
  assert.equal(itinerary.days.length, 1)
  assert.equal(itinerary.days[0].stops[0].title, 'Trailhead')

  const list = await request('/api/itineraries', { headers: auth })
  assert.equal(list.status, 200)
  const trips = (await list.json()) as { id: string }[]
  assert.deepEqual(
    trips.map((trip) => trip.id),
    [itinerary.id],
  )

  const unknownDestination = await postJson(
    '/api/itineraries',
    { destinationSlug: 'no-such-place', title: 'Nowhere' },
    auth,
  )
  assert.equal(unknownDestination.status, 400)
  assert.deepEqual(await unknownDestination.json(), {
    error: 'Validation failed',
    fields: { destinationId: 'Destination not found' },
  })

  const invalidBody = await postJson('/api/itineraries', { destinationSlug: publishedSlug }, auth)
  assert.equal(invalidBody.status, 400)
  const invalidFields = (await invalidBody.json()) as { fields: Record<string, string> }
  assert.ok(invalidFields.fields.title)

  // Someone else's itinerary is a 404, not a 403 leak.
  const otherUser = await prisma.user.create({
    data: { fullName: 'Other Trekker', email: 'other@example.com', passwordHash: 'x' },
  })
  const strangerToken = signToken(otherUser.id, otherUser.tokenVersion)
  const strangerRead = await request(`/api/itineraries/${itinerary.id}`, {
    headers: { authorization: `Bearer ${strangerToken}` },
  })
  assert.equal(strangerRead.status, 404)
})
