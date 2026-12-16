import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const LEDGER = 'db/ledger-migrations'

// Tables the ledger leaves in place, replayed statically from the migration SQL.
function liveTables(): Set<string> {
  const live = new Set<string>()
  const statement = /\bCREATE\s+(?:VIRTUAL\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["`]?(\w+)|\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?["`]?(\w+)|\bALTER\s+TABLE\s+["`]?(\w+)["`]?\s+RENAME\s+TO\s+["`]?(\w+)/gi
  for (const name of readdirSync(LEDGER).filter(file => /^\d{3}_[a-z0-9_]+\.sql$/.test(file)).sort()) {
    const sql = readFileSync(join(LEDGER, name), 'utf8').replace(/--[^\n]*/g, '')
    for (const [, created, dropped, from, to] of sql.matchAll(statement)) {
      if (created) live.add(created)
      else if (dropped) live.delete(dropped)
      else { live.delete(from); live.add(to) }
    }
  }
  return new Set([...live].filter(table => !table.startsWith('_')))
}

function sources(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path]
  return readdirSync(path).flatMap(name => sources(join(path, name))).filter(file => /\.(ts|tsx|mjs)$/.test(file))
}

// retired_table_rows is the archive migration 012 filled with the rows
// of the tables it dropped. Do not add new entries: retire dead tables instead.
const UNREFERENCED = ['retired_table_rows']

describe('D1 tables', () => {
  it('are each read or written by application code', () => {
    const code = ['app', 'lib', 'worker.ts', 'scripts'].flatMap(sources).map(file => readFileSync(file, 'utf8')).join('\n')
    const orphaned = [...liveTables()].filter(table => !new RegExp(`\\b${table}\\b`).test(code)).sort()
    // A table nothing reads is dead schema: retire it with the code that used it.
    expect(orphaned).toEqual(UNREFERENCED)
  })
})
