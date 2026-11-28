import { z } from 'zod'
import { nullableDate } from './fields.js'

/** Money stored in Decimal(12, 2): finite, non-negative, rounded to paise. */
const money = z.coerce
  .number()
  .finite('Enter a valid amount')
  .min(0, 'Cost cannot be negative')
  .max(9_999_999_999.99, 'That amount is too large')
  .transform((value) => Math.round(value * 100) / 100)

const stopSchema = z.object({
  timeSlot: z.string().trim().min(1, 'Time slot is required').max(40),
  title: z.string().trim().min(1, 'Stop title is required').max(140),
  description: z.string().trim().max(2000).nullish(),
  estimatedCost: money.nullish(),
  sortOrder: z.coerce.number().int().min(0).optional(),
})

const daySchema = z.object({
  dayNumber: z.coerce.number().int().min(1, 'Day number must be 1 or higher'),
  dayDate: nullableDate,
  notes: z.string().trim().max(4000).nullish(),
  stops: z.array(stopSchema).max(50).optional(),
})

const numTravelersSchema = z.coerce
  .number()
  .int()
  .min(1, 'At least one traveller is required')
  .max(50, 'Traveller count is too high')

const statusSchema = z.enum(['DRAFT', 'UPCOMING', 'COMPLETED'])

/**
 * The shared field set deliberately has no defaults. A default on a field that
 * a PATCH omits would be materialized by zod even through `.partial()`, silently
 * resetting a 5-traveller completed trip to 1 traveller and "draft". Defaults
 * belong only to the create schema, below.
 */
const itineraryFields = z.object({
  destinationId: z.string().min(1).optional(),
  destinationSlug: z.string().min(1).optional(),
  title: z.string().trim().min(1, 'Title is required').max(140),
  startingPoint: z.string().trim().max(140).nullish(),
  startDate: nullableDate,
  endDate: nullableDate,
  numTravelers: numTravelersSchema,
  totalBudget: money.nullish(),
  status: statusSchema,
  /** JSON blob of the rich client plan; the server stores it verbatim. */
  clientPlan: z.string().max(200000).nullish(),
  days: z.array(daySchema).max(60).optional(),
})

export const createItinerarySchema = itineraryFields
  .extend({
    numTravelers: numTravelersSchema.default(1),
    status: statusSchema.default('DRAFT'),
  })
  .refine((value) => Boolean(value.destinationId || value.destinationSlug), {
    message: 'Choose a destination',
    path: ['destinationId'],
  })

export const updateItinerarySchema = itineraryFields.partial()

export type DayInput = z.infer<typeof daySchema>
export type StopInput = z.infer<typeof stopSchema>
