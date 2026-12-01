import { describe, expect, it, vi } from 'vitest'
import type { TestAPI } from 'vitest'
import { parseShard, shardTests } from './shard'

describe('migration test sharding (#297)', () => {
  it('parses k/N and rejects out-of-range shards', () => {
    expect(parseShard(undefined)).toBeNull()
    expect(parseShard('')).toBeNull()
    expect(parseShard('2/4')).toEqual({ index: 2, total: 4 })
    expect(() => parseShard('5/4')).toThrow(/out of range/)
  })

  it('deals every test to exactly one shard, round-robin', () => {
    const total = 4
    const ran: number[][] = []
    for (let index = 1; index <= total; index += 1) {
      const runs: number[] = []
      const base = vi.fn((name: string) => runs.push(Number(name))) as unknown as TestAPI
      ;(base as unknown as { skip: unknown }).skip = vi.fn()
      const it = shardTests(base, { index, total })
      for (let n = 0; n < 10; n += 1) it(String(n), () => {})
      ran.push(runs)
    }
    expect(ran).toEqual([[0, 4, 8], [1, 5, 9], [2, 6], [3, 7]])
  })

  it('runs everything when no shard is set', () => {
    const base = vi.fn() as unknown as TestAPI
    expect(shardTests(base, null)).toBe(base)
  })
})
