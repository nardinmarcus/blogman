import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const LEDGER = 'db/ledger-migrations'
const FROZEN = 'tests/migrations/frozen-ledger.sha256'

const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
const numberOf = (name: string) => Number(name.slice(0, 3))

const frozen = new Map(
  readFileSync(FROZEN, 'utf8').trim().split('\n').map(line => {
    const [hash, name] = line.split(/\s+/)
    return [name, hash] as const
  }),
)
const files = readdirSync(LEDGER).filter(name => /^\d{3}_/.test(name))
const lastFrozen = Math.max(...[...frozen.keys()].map(numberOf))

describe('ledger migrations are forward-only', () => {
  it('never change a merged migration or any of its companions', () => {
    const changed = [...frozen].filter(([name, hash]) => !files.includes(name) || sha256(join(LEDGER, name)) !== hash)
    // A merged migration may already be in some ledger. Add the next numbered
    // migration instead; the runner's verify rejects edited checksums anyway.
    expect(changed.map(([name]) => name)).toEqual([])
  })

  it('add companions only to a new, higher-numbered migration', () => {
    const late = files.filter(name => !frozen.has(name) && numberOf(name) <= lastFrozen)
    expect(late).toEqual([])
  })

  it('guard every dropped table with a preflight or data sidecar', () => {
    const unguarded = files
      .filter(name => /^\d{3}_[a-z0-9_]+\.sql$/.test(name))
      .filter(name => {
        const sql = readFileSync(join(LEDGER, name), 'utf8')
        // Scratch tables a migration creates for itself are prefixed `_migration_`.
        const drops = [...sql.matchAll(/^\s*DROP TABLE(?: IF EXISTS)?\s+["`]?(\w+)/gim)].map(match => match[1])
        if (!drops.some(table => !table.startsWith('_migration_'))) return false
        const stem = name.replace(/\.sql$/, '')
        return !files.includes(`${stem}.data.mjs`) && !files.includes(`${stem}.preflight.sql`)
      })
    expect(unguarded).toEqual([])
  })
})

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? sources(path) : /\.(ts|tsx|mjs)$/.test(path) ? [path] : []
  })
}

describe('request code', () => {
  it('runs no DDL: schema changes go through the migration ledger', () => {
    const ddl = /\b(CREATE|ALTER|DROP)\s+(TABLE|(UNIQUE\s+)?INDEX|TRIGGER|VIEW|VIRTUAL\s+TABLE)\b/i
    const offending = ['app', 'lib', 'worker.ts'].flatMap(path => (statSync(path).isDirectory() ? sources(path) : [path]))
      .flatMap(file => readFileSync(file, 'utf8').split('\n').map((line, index) => ({ line, at: `${file}:${index + 1}` })))
      .filter(({ line }) => ddl.test(line))
      .map(({ at }) => at)
    expect(offending).toEqual([])
  })
})
