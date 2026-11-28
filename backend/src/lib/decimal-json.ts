import { Prisma } from '@prisma/client'

let installed = false

/**
 * Serialises Prisma `Decimal` money values as JSON numbers, not strings.
 *
 * decimal.js defines `toJSON()`, and `JSON.stringify` calls it *before* any
 * replacer sees the value — so `app.set('json replacer', …)` can never convert a
 * Decimal; by then it is already a string. Overriding `toJSON` is the one hook
 * that runs in time, and it costs nothing per response.
 *
 * Values are 2-decimal money, far inside Number.MAX_SAFE_INTEGER, so the
 * conversion loses no paise here. (On Postgres, keep money at
 * @db.Decimal(12, 2) and this stays exact.)
 */
export function installDecimalJson(): void {
  if (installed) return
  installed = true
  ;(Prisma.Decimal.prototype as unknown as { toJSON: () => number }).toJSON = function toJSON(
    this: Prisma.Decimal,
  ) {
    return this.toNumber()
  }
}
