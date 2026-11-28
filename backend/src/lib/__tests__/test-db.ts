/**
 * A disposable database for route integration tests.
 *
 * The real migrations are applied to a fresh SQLite file in the OS temp folder,
 * so a test never touches `backend/prisma/dev.db` and starts from a known-empty
 * schema. Import this module before anything that constructs a PrismaClient:
 * it sets DATABASE_URL first, and `dotenv` does not override variables that are
 * already set.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const backendDir = fileURLToPath(new URL('../../../', import.meta.url))
const workdir = mkdtempSync(path.join(tmpdir(), 'pathyatra-api-test-'))
const dbFile = path.join(workdir, 'test.db')

process.env.DATABASE_URL = `file:${dbFile}`
process.env.NODE_ENV = 'test'
// env.ts refuses to boot without a real secret; CI has no backend/.env.
process.env.JWT_SECRET ??= 'test-only-secret-0123456789abcdef0123456789abcdef'
process.env.ADMIN_SEED_PASSWORD ??= 'test-only-bootstrap-password'

execFileSync(path.join(backendDir, 'node_modules', '.bin', 'prisma'), ['migrate', 'deploy'], {
  cwd: backendDir,
  env: { ...process.env, DATABASE_URL: `file:${dbFile}` },
  stdio: 'pipe',
})

export const testDatabaseUrl = `file:${dbFile}`

/** Removes the temp database; safe to call more than once. */
export function removeTestDatabase(): void {
  rmSync(workdir, { recursive: true, force: true })
}
