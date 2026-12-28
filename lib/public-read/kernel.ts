/**
 * L2 — canonical public read kernel (issue #67).
 *
 * Pure DB logic that serves every public reading path from canonical D1 facts.
 * No legacy `posts` SELECT drives a visibility / lifecycle / address / pinned
 * decision here — those come from `formal_publications` +
 * `article_versions` (+ `article_slug_addresses` for the single-hop registry).
 * SQLite JSON1 (`json_extract`) reads the latest immutable snapshot's
 * access-control + pinned facts so list filtering and pin-ordering stay
 * canonical and happen in SQL (correct pagination on real D1 / in tests).
 */

import type { Database } from '@/lib/repositories/schema'
import { throwDatabaseMigrationRequired } from '@/lib/database-errors'
import {
  articleFromCanonicalRow,
  CANONICAL_ROW_COLUMNS,
  CARD_COLUMNS,
  FEED_COLUMNS,
  LATEST_FIELDS,
  CANONICAL_LATEST_JOIN,
  MANAGEMENT,
  discoveryConditions,
  readCanonicalRows,
} from './canon'
import type {
  PublicArticle,
  PublicArticleResolution,
  PublicLifecycle,
  PublicListOptions,
} from './types'

interface FormalRow {
  article_id: number
  version: number
  slug: string
  lifecycle: PublicLifecycle
  first_published_at: number
  published_at: number
}

/* ------------------------------------------------------------------ */
/* single-hop detail resolution                                        */
/* ------------------------------------------------------------------ */

interface DetailRow {
  reg_kind: 'current' | 'candidate' | 'historical' | null
  reg_article_id: number | null
  reg_current_slug: string | null
  article_id: number | null
  version: number | null
  slug: string | null
  lifecycle: PublicLifecycle | null
  first_published_at: number | null
  published_at: number | null
  snapshot_json: string | null
  latest_snapshot_json: string | null
  post_ref: number | null
}

/**
 * ONE collapsed detail-resolution read (#244 P0): the slug-address registry
 * (current/candidate/historical + historical single-hop target), the formal
 * publication row (registry miss → formal-slug fallback), the formal version
 * snapshot, the LATEST version snapshot (ADR 0007 management fields) and the
 * legacy post_ref all arrive in a single roundtrip.
 *
 * Semantics preserved vs. the previous six sequential reads:
 *   - `current`    → served directly,
 *   - `historical` → 301 single-hop to the registry's current address
 *     (historical without a registered current → formal-slug fallback),
 *   - `candidate`  → not publicly resolvable,
 *   - registry miss → `formal_publications.slug` fallback (pre-backfill),
 *   - formal row without its frozen version snapshot → no observable article.
 */
const DETAIL_QUERY = `
SELECT
  reg.kind AS reg_kind,
  reg.article_id AS reg_article_id,
  regcur.slug AS reg_current_slug,
  f.article_id, f.version, f.slug AS slug, f.lifecycle,
  f.first_published_at, f.published_at,
  v.snapshot_json,
  ${LATEST_FIELDS} AS latest_snapshot_json,
  COALESCE(a.post_ref, 0) AS post_ref
FROM article_slug_addresses reg
LEFT JOIN article_slug_addresses regcur
  ON regcur.article_id = reg.article_id AND regcur.kind = 'current'
LEFT JOIN formal_publications f ON f.article_id = reg.article_id
LEFT JOIN article_versions v ON v.article_id = f.article_id AND v.version = f.version
${CANONICAL_LATEST_JOIN}
LEFT JOIN articles a ON a.id = f.article_id
WHERE reg.slug = ?
UNION ALL
SELECT
  NULL, NULL, NULL,
  f.article_id, f.version, f.slug, f.lifecycle,
  f.first_published_at, f.published_at,
  v.snapshot_json,
  ${LATEST_FIELDS},
  COALESCE(a.post_ref, 0)
FROM formal_publications f
JOIN article_versions v ON v.article_id = f.article_id AND v.version = f.version
${CANONICAL_LATEST_JOIN}
LEFT JOIN articles a ON a.id = f.article_id
WHERE f.slug = ?
  AND NOT EXISTS (SELECT 1 FROM article_slug_addresses WHERE slug = ?)`

/**
 * Resolve a requested public address to its CANONICAL article:
 *
 *   1. single-hop via the slug-address registry (historical → current, 301),
 *   2. fall back to `formal_publications.slug` when the registry is not yet
 *      backfilled on this DB (post-migration safety),
 *   3. load the frozen `article_versions` snapshot at the formal version.
 *
 * Returns `redirectSlug` for a historical address so the route can issue a
 * permanent redirect without chaining. Returns `null` for unknown addresses
 * and un-registered candidates (not yet live → 404).
 */
export async function resolvePublicArticle(
  db: Database,
  slug: string,
): Promise<PublicArticleResolution> {
  // Single collapsed fact read: registry resolution + formal row + formal
  // version + latest version + post_ref (#244 P0 query budget). A missing
  // canonical table surfaces DATABASE_MIGRATION_REQUIRED.
  let row: DetailRow | null = null
  try {
    const { results } = await db
      .prepare(DETAIL_QUERY)
      .bind(slug, slug, slug)
      .all<DetailRow>()
    row = results?.[0] ?? null
  } catch (error) {
    throwDatabaseMigrationRequired(error)
  }
  if (!row) {
    return { article: null, redirectSlug: null }
  }

  const regKind = row.reg_kind
  // A reserved candidate is not publicly resolvable before go-live.
  if (regKind === 'candidate') {
    return { article: null, redirectSlug: null }
  }
  // Historical address whose article has no registered current address:
  // serve only through the formal live slug (pre-backfill semantics).
  if (regKind === 'historical' && !row.reg_current_slug) {
    if (row.article_id == null || row.slug !== slug) {
      return { article: null, redirectSlug: null }
    }
  }
  // Historical single-hop carries the article's CURRENT address for the 301.
  const redirectSlug = regKind === 'historical' ? row.reg_current_slug ?? null : null
  // No formal publication fact, or no frozen version snapshot → not observable.
  if (
    row.article_id == null ||
    row.version == null ||
    !row.snapshot_json ||
    row.lifecycle == null ||
    row.slug == null ||
    row.first_published_at == null ||
    row.published_at == null
  ) {
    return { article: null, redirectSlug }
  }

  const formal: FormalRow = {
    article_id: row.article_id,
    version: row.version,
    slug: row.reg_current_slug ?? row.slug,
    lifecycle: row.lifecycle,
    first_published_at: row.first_published_at,
    published_at: row.published_at,
  }
  // Management fields come from the LATEST version (immediate article-level
  // commands); content stays anchored to the formal version.
  const article = articleFromCanonicalRow({
    ...formal,
    snapshot_json: row.snapshot_json,
    post_ref: row.post_ref ?? 0,
    latest_snapshot_json: row.latest_snapshot_json,
  })

  // A historical single-hop must carry the CURRENT slug, never the old one.
  if (redirectSlug) {
    article.slug = redirectSlug
  }
  return { article, redirectSlug }
}

/* ------------------------------------------------------------------ */
/* canonical public list (home / category / feed / sitemap)            */
/* ------------------------------------------------------------------ */

/**
 * List the CANONICAL public articles: lifecycle published (from
 * `formal_publications`), non-deleted, and — unless told otherwise — public
 * (no password, not hidden — read from the frozen version snapshot JSON via
 * JSON1). Ordered by pinned first, then first-published descending, so the
 * projection/FTS ordering and pagination are stable across rebuilds.
 */
export async function listPublicArticles(
  db: Database,
  options: PublicListOptions = {},
  projection: 'full' | 'card' | 'feed' = 'full',
): Promise<PublicArticle[]> {
  const {
    limit = 50,
    offset = 0,
    includePassword = false,
    includeHidden = false,
    category,
  } = options


  const conditions = discoveryConditions({ includePassword, includeHidden })
  const params: unknown[] = []
  if (category && category.trim()) {
    conditions.push(`COALESCE(${MANAGEMENT.category}, '') = ?`)
    params.push(category)
  }

  const where = conditions.join(' AND ')
  const columns = projection === 'card' ? CARD_COLUMNS : projection === 'feed' ? FEED_COLUMNS : CANONICAL_ROW_COLUMNS
  const rows = await readCanonicalRows(
    db,
    `SELECT ${columns}
     FROM formal_publications f
     JOIN article_versions v ON v.article_id = f.article_id AND v.version = f.version
     ${CANONICAL_LATEST_JOIN}
     JOIN articles a ON a.id = f.article_id
     WHERE ${where}
     ORDER BY COALESCE(${MANAGEMENT.is_pinned}, 0) DESC, f.first_published_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  )
  return rows.map(articleFromCanonicalRow)
}

/** Canonical public count (honours the same access-control options). */
export async function countPublicArticles(
  db: Database,
  options: Omit<PublicListOptions, 'limit' | 'offset'> = {},
): Promise<number> {
  const { includePassword = false, includeHidden = false, category } = options

  const conditions = discoveryConditions({ includePassword, includeHidden })
  const params: unknown[] = []
  if (category && category.trim()) {
    conditions.push(`COALESCE(${MANAGEMENT.category}, '') = ?`)
    params.push(category)
  }
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n
     FROM formal_publications f
     JOIN article_versions v ON v.article_id = f.article_id AND v.version = f.version
     ${CANONICAL_LATEST_JOIN}
     WHERE ${conditions.join(' AND ')}`,
    )
    .bind(...params)
    .first<{ n: number }>()
    .catch(throwDatabaseMigrationRequired)
  return row?.n ?? 0
}

/**
 * Search the public surface. FTS (`posts_fts`) is a REBUILDABLE projection —
 * it locates candidate rows, then each hit is re-anchored to the canonical
 * formal set (`formal_publications` + `article_versions`) and access-control
 * rules are re-applied. A hit whose canonical lifecycle is unpublished /
 * deleted / hidden / passworded is dropped.
 */
export async function searchPublicArticles(
  db: Database,
  query: string,
  limit = 50,
): Promise<PublicArticle[]> {
  if (!query.trim()) return []


  let candidates: { post_ref: number }[] = []
  try {
    const { results } = await db
      .prepare(
        `SELECT a.post_ref AS post_ref FROM article_fts
       JOIN articles a ON a.id = article_fts.rowid
       WHERE article_fts MATCH ?
       LIMIT ?`,
      )
      .bind(query, limit * 4)
      .all<{ post_ref: number }>()
    candidates = results ?? []
  } catch (error) {
    // A missing FTS table is a migration fault; an FTS parse error stays a
    // best-effort empty result (a LIKE scan is NOT canonical-safe here).
    if (/no such table:/i.test(error instanceof Error ? error.message : String(error))) {
      throwDatabaseMigrationRequired(error)
    }
    return []
  }
  if (candidates.length === 0) return []

  const all = await listPublicArticles(db, { limit: 1000, includeHidden: false, includePassword: false })
  const byPostRef = new Map<number, PublicArticle>()
  for (const article of all) byPostRef.set(article.id, article)

  const matched: PublicArticle[] = []
  for (const candidate of candidates) {
    const article = byPostRef.get(candidate.post_ref)
    if (article?.live) matched.push(article)
    if (matched.length >= limit) break
  }
  // Keep deterministic ordering (pinned + recency) for stable results.
  return matched
}
