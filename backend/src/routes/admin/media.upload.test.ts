import assert from 'node:assert/strict'
import test, { after, before, mock } from 'node:test'
import type { AddressInfo } from 'node:net'
// Must stay first: it points Prisma at the temp database before the client exists.
import { removeTestDatabase } from '../../lib/__tests__/test-db.js'

/**
 * Upload route test with Cloudinary mocked.
 *
 * The route's only outbound call is `uploadImage`, so replacing that module is
 * enough to exercise the whole handler — multer parsing, magic-byte validation,
 * the destination check, the cover swap, the audit write and the response shape
 * — without a network call or real credentials. No test ever reaches Cloudinary.
 */

const uploaded: { buffer: Buffer; folder: string; altText?: string }[] = []

mock.module('../../services/cloudinary.js', {
  namedExports: {
    uploadImage: async (buffer: Buffer, folder: string, options: { altText?: string } = {}) => {
      uploaded.push({ buffer, folder, altText: options.altText })
      return {
        secure_url: `https://res.cloudinary.test/${folder}/${uploaded.length}.png`,
        public_id: `pathyatra/${folder}/${uploaded.length}`,
        width: 1200,
        height: 800,
        format: 'png',
        bytes: buffer.byteLength,
      }
    },
    destroyImage: async () => undefined,
  },
})

const express = (await import('express')).default
const { adminMediaRouter } = await import('./media.js')
const { errorHandler, notFoundHandler } = await import('../../lib/api-error.js')
const { prisma } = await import('../../lib/prisma.js')

/** 1×1 PNG signature plus padding: enough for the magic-byte check. */
const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
])

let server: ReturnType<ReturnType<typeof express>['listen']>
let baseUrl = ''
let adminId = ''
let destinationId = ''
let existingCoverId = ''

before(async () => {
  const app = express()
  // Stands in for requireAuth/requireAdmin: the handler only needs a verified
  // admin id, and the auth middleware has its own tests.
  app.use((req, _res, next) => {
    req.userId = adminId
    req.userRole = 'ADMIN'
    next()
  })
  app.use('/api/admin/media', adminMediaRouter)
  app.use(notFoundHandler)
  app.use(errorHandler)

  adminId = (
    await prisma.user.create({
      data: { fullName: 'Test Admin', email: 'admin@example.com', passwordHash: 'x', role: 'ADMIN' },
    })
  ).id

  const category = await prisma.category.create({
    data: { name: 'Adventure', slug: 'test-adventure' },
  })
  destinationId = (
    await prisma.destination.create({
      data: { categoryId: category.id, name: 'Test Peak', slug: 'test-peak', status: 'PUBLISHED' },
    })
  ).id

  existingCoverId = (
    await prisma.destinationImage.create({
      data: {
        destinationId,
        url: 'https://res.cloudinary.test/existing.png',
        publicId: 'pathyatra/existing',
        isCover: true,
      },
    })
  ).id

  server = app.listen(0)
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
  await prisma.$disconnect()
  mock.reset()
  removeTestDatabase()
})

function uploadForm(options: { destination?: string; isCover?: boolean; altText?: string } = {}) {
  const form = new FormData()
  form.append('images', new File([new Uint8Array(PNG_BYTES)], 'peak.png', { type: 'image/png' }))
  if (options.destination) form.append('destinationId', options.destination)
  if (options.isCover) form.append('isCover', 'true')
  if (options.altText) form.append('altText', options.altText)
  return form
}

test('POST /api/admin/media/upload stores an image through the mocked uploader', async () => {
  const response = await fetch(`${baseUrl}/api/admin/media/upload`, {
    method: 'POST',
    body: uploadForm({ destination: destinationId, altText: 'A test peak at dawn' }),
  })

  assert.equal(response.status, 201)
  const body = (await response.json()) as { items: { id: string; url: string; altText: string }[] }
  assert.equal(body.items.length, 1)
  assert.match(body.items[0].url, /^https:\/\/res\.cloudinary\.test\/travel-destinations\//)

  // The uploader received the real bytes and the destination-scoped folder.
  assert.equal(uploaded.length, 1)
  assert.equal(uploaded[0].folder, 'travel-destinations')
  assert.equal(uploaded[0].altText, 'A test peak at dawn')
  assert.deepEqual([...uploaded[0].buffer.subarray(0, 8)], [...PNG_BYTES.subarray(0, 8)])

  const saved = await prisma.destinationImage.findUnique({ where: { id: body.items[0].id } })
  assert.ok(saved)
  assert.equal(saved.destinationId, destinationId)
  assert.equal(saved.altText, 'A test peak at dawn')

  const audit = await prisma.auditLog.findFirst({ where: { adminId, action: 'media.upload' } })
  assert.ok(audit, 'the upload is written to the audit trail')
})

test('the first upload marked as cover replaces the previous cover', async () => {
  const response = await fetch(`${baseUrl}/api/admin/media/upload`, {
    method: 'POST',
    body: uploadForm({ destination: destinationId, isCover: true }),
  })
  assert.equal(response.status, 201)

  const [previous, current] = await Promise.all([
    prisma.destinationImage.findUnique({ where: { id: existingCoverId } }),
    prisma.destinationImage.findFirst({ where: { destinationId, isCover: true } }),
  ])
  assert.equal(previous?.isCover, false)
  assert.notEqual(current?.id, existingCoverId)
})

test('POST /api/admin/media/upload rejects a file that is not really an image', async () => {
  const form = new FormData()
  form.append(
    'images',
    new File([new Uint8Array(Buffer.from('not an image at all'))], 'fake.png', { type: 'image/png' }),
  )

  const response = await fetch(`${baseUrl}/api/admin/media/upload`, { method: 'POST', body: form })
  assert.equal(response.status, 400)
  const body = (await response.json()) as { error: string }
  assert.match(body.error, /not a real JPEG, PNG or WebP image/)

  // The rejection happens before the image reaches Cloudinary.
  assert.equal(uploaded.length, 2)
})

test('POST /api/admin/media/upload rejects a request with no files', async () => {
  const response = await fetch(`${baseUrl}/api/admin/media/upload`, {
    method: 'POST',
    body: new FormData(),
  })
  assert.equal(response.status, 400)
  assert.match(((await response.json()) as { error: string }).error, /at least one image/)
})

test('POST /api/admin/media/upload rejects an unknown destination', async () => {
  const response = await fetch(`${baseUrl}/api/admin/media/upload`, {
    method: 'POST',
    body: uploadForm({ destination: 'does-not-exist' }),
  })
  assert.equal(response.status, 400)
  assert.match(((await response.json()) as { error: string }).error, /Destination not found/)
})
