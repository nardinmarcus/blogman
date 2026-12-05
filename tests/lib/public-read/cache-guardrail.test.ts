import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? sources(path) : /\.tsx?$/.test(path) ? [path] : []
  })
}

describe('public reads', () => {
  // Password, hidden and unpublish state must apply on the next request.
  // Define invalidation and access-control semantics before changing this.
  it('are never cached across requests', () => {
    const crossRequestCache = /\bunstable_cache\b|['"]use cache(:[a-z]+)?['"]|\bcacheLife\(|\bcacheTag\(/
    const offending = ['app', 'lib'].flatMap(sources).flatMap(file =>
      readFileSync(file, 'utf8').split('\n')
        .map((line, index) => ({ line, at: `${file}:${index + 1}` }))
        .filter(({ line }) => crossRequestCache.test(line))
        .map(({ at }) => at))
    expect(offending).toEqual([])
  })
})
