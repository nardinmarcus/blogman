import type { TestAPI } from 'vitest'

export interface Shard {
  index: number
  total: number
}

/** `MIGRATION_SHARD="k/N"` (1-based); anything else means run every test. */
export function parseShard(value: string | undefined): Shard | null {
  const match = value?.trim().match(/^(\d+)\/(\d+)$/)
  if (!match) return null
  const index = Number(match[1])
  const total = Number(match[2])
  if (total < 1 || index < 1 || index > total) throw new Error(`MIGRATION_SHARD out of range: ${value}`)
  return { index, total }
}

/**
 * #297 — CI runs the migration file as N parallel jobs. Tests are dealt
 * round-robin by declaration order, so every test runs in exactly one shard
 * and the slow neighbours land in different shards.
 */
export function shardTests(base: TestAPI, shard: Shard | null): TestAPI {
  if (!shard) return base
  let position = -1
  const pick = () => {
    position += 1
    return position % shard.total === shard.index - 1 ? base : base.skip
  }
  const sharded = ((...args: Parameters<TestAPI>) => pick()(...args)) as TestAPI
  sharded.each = ((...table: Parameters<TestAPI['each']>) => pick().each(...table)) as TestAPI['each']
  return sharded
}
