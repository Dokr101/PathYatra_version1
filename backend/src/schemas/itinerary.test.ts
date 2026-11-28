import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createItinerarySchema, updateItinerarySchema } from './itinerary.js'

test('create applies traveller and status defaults', () => {
  const parsed = createItinerarySchema.parse({ title: 'A week in Pokhara', destinationSlug: 'pokhara' })
  assert.equal(parsed.numTravelers, 1)
  assert.equal(parsed.status, 'DRAFT')
})

test('partial update leaves omitted travellers and status untouched', () => {
  const parsed = updateItinerarySchema.parse({ title: 'Renamed trip' })
  assert.equal('numTravelers' in parsed, false)
  assert.equal('status' in parsed, false)
})

test('partial update still validates values it is given', () => {
  assert.equal(updateItinerarySchema.safeParse({ numTravelers: 0 }).success, false)
  assert.equal(updateItinerarySchema.safeParse({ status: 'archived' }).success, false)
})
