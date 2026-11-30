import type { Database } from '@/lib/repositories/schema'
import type { CategoryRow } from '@/lib/repositories/types'
import { throwDatabaseMigrationRequired } from '@/lib/database-errors'
import { CANONICAL_LATEST_JOIN, MANAGEMENT, discoveryConditions } from './canon'

async function classified<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise
  } catch (error) {
    throwDatabaseMigrationRequired(error)
  }
}

/**
 * Public category membership from Canonical Facts. A database without the
 * canonical schema surfaces DATABASE_MIGRATION_REQUIRED instead of an empty
 * list.
 */
export async function listPublicCategoryMembership(db: Database): Promise<CategoryRow[]> {
  // Taxonomy membership and visibility both follow latest management;
  // formal publication still controls lifecycle and content eligibility.
  const { results } = await classified(db
    .prepare(
      `SELECT cat.name, cat.slug, COUNT(*) AS post_count
       FROM formal_publications f
       JOIN article_versions v ON v.article_id = f.article_id AND v.version = f.version
       ${CANONICAL_LATEST_JOIN}
       JOIN categories cat ON cat.name = ${MANAGEMENT.category}
       WHERE ${discoveryConditions().join(' AND ')}
         AND COALESCE(${MANAGEMENT.category}, '') <> ''
       GROUP BY cat.name, cat.slug
       ORDER BY cat.name`,
    )
    .all<CategoryRow>())

  return results ?? []
}
