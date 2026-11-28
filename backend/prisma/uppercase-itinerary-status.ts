/**
 * One-off data migration script: uppercases existing `Itinerary.status` values
 * ('draft' | 'upcoming' | 'completed' -> 'DRAFT' | 'UPCOMING' | 'COMPLETED')
 * so the SQLite table matches the UPPER_CASE `ItineraryStatus` Prisma enum.
 */
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const updated = await prisma.$executeRawUnsafe(
    `UPDATE "Itinerary"
     SET "status" = UPPER("status")
     WHERE "status" IN ('draft', 'upcoming', 'completed')`,
  )
  console.log(`Updated ${updated} Itinerary row(s) to UPPER_CASE status.`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
