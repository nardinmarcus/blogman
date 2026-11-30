/**
 * L4 — public read on a ledger-only DB (issues #69, #279).
 *
 * posts is RETIRED from the public runtime, and a database without the
 * canonical fact tables is a migration fault rather than an empty site: every
 * public read path surfaces DATABASE_MIGRATION_REQUIRED (HTTP 503 at the
 * routes) and NEVER falls back to the legacy `posts` projection.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { bootstrapState, teardownState, createDatabase, query } from '@/tests/lib/article-commands/helpers'
import { getPublicCategories, searchPosts } from '@/lib/db'
import { listPublicArticles, resolvePublicArticle, searchPublicArticles, countPublicArticles } from '@/lib/public-read'

let state = ''
const cleanup: string[] = []

beforeAll(async () => {
  state = mkdtempSync(join(tmpdir(), 'blogman-b69-public-read-ledger-only-'))
  cleanup.push(state)
  await bootstrapState(state, { ledgerOnly: true })
}, 300_000)

afterAll(async () => {
  await teardownState()
  for (const dir of cleanup) rmSync(dir, { recursive: true, force: true })
})

async function expectMigrationRequired(read: Promise<unknown>): Promise<void> {
  await expect(read).rejects.toMatchObject({ code: 'DATABASE_MIGRATION_REQUIRED' })
}

describe('lib/public-read — ledger-only DB requires migration (no posts fallback)', { timeout: 600_000 }, () => {
  it('canonical tables absent → detail/list/count/search/categories surface migration required', async () => {
    // A legacy posts row exists on the ledger-only DB; no reader may surface it.
    await query(
      `INSERT INTO posts (slug, title, content, html, description, category, tags, status, is_pinned, is_hidden, published_at)
       VALUES ('legacy_ro', 'Legacy Readonly', 'legacy body', '<p>legacy body</p>', 'desc', 'AI', '["x"]', 'published', 0, 0, 1700000000)`,
    )
    await query(`INSERT OR IGNORE INTO categories (name, slug) VALUES ('AI', 'ai')`)

    await expectMigrationRequired(resolvePublicArticle(createDatabase(), 'legacy_ro'))
    await expectMigrationRequired(listPublicArticles(createDatabase()))
    await expectMigrationRequired(countPublicArticles(createDatabase()))
    await expectMigrationRequired(searchPublicArticles(createDatabase(), 'legacy'))
    await expectMigrationRequired(searchPosts(createDatabase(), 'legacy', 20))
    await expectMigrationRequired(getPublicCategories(createDatabase()))
  })
})
