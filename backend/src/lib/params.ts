import type { Request } from 'express'
import type { z } from 'zod'
import { ApiError } from './api-error.js'

/**
 * Express 5 types route params as `string | string[]`. Every route in this API
 * uses single-segment params, so return the first value.
 */
export function param(req: Request, name: string): string {
  const value = req.params[name]
  if (Array.isArray(value)) return value[0] ?? ''
  return value ?? ''
}

/**
 * A query filter that must be a value the API actually writes. An empty
 * parameter means "no filter"; a typo is a 400 instead of a silently empty
 * table (or a Prisma validation error surfacing as a 500).
 */
export function filterParam<T extends string>(
  schema: z.ZodType<T>,
  raw: string,
  label: string,
  allowed: readonly string[],
): T | '' {
  const value = raw.trim()
  if (!value) return ''
  const parsed = schema.safeParse(value)
  if (!parsed.success) {
    throw new ApiError(400, `Unknown ${label} filter. Use one of: ${allowed.join(', ')}.`)
  }
  return parsed.data
}
