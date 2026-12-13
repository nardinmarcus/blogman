/**
 * Shared D1 state helpers: a real local D1 migrated through the full ledger.
 *
 * The ledger is applied by the real runner (wrangler d1 --local --persist-to)
 * once per ledger content, then copied into each fresh state. Queries run
 * in-process against that same state through Miniflare (the workerd engine
 * wrangler uses), instead of one wrangler CLI spawn per statement.
 */

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'

export const repoRoot = process.cwd()
export const wranglerPath = join(repoRoot, 'node_modules', '.bin', 'wrangler')
export const runnerPath = join(repoRoot, 'scripts', 'migrations.mjs')
export const configPath = join(repoRoot, 'wrangler.toml')

type D1Rows = { results?: unknown[]; success?: boolean; meta?: Record<string, unknown> }

const stateDirectories: string[] = []
const openStates = new Map<string, { mf: Miniflare; db: D1Database }>()
const databaseId = /^database_id\s*=\s*"([^"]+)"/m.exec(readFileSync(configPath, 'utf8'))![1]

export function createState(): string {
  const state = mkdtempSync(join(tmpdir(), 'blogman-article-shadow-'))
  stateDirectories.push(state)
  return state
}

async function closeState(state: string): Promise<void> {
  const open = openStates.get(state)
  openStates.delete(state)
  await open?.mf.dispose()
}

export async function cleanupStates(): Promise<void> {
  for (const state of stateDirectories.splice(0)) {
    await closeState(state)
    rmSync(state, { recursive: true, force: true })
  }
}

export function spawnOk(label: string, args: string[], cwd = repoRoot): string {
  const result = spawnSync(args[0], args.slice(1), { cwd, encoding: 'utf8' })
  if (result.status !== 0) {
    throw new Error(`${label} failed: ${result.stderr.trim() || result.stdout.trim()}`)
  }
  return result.stdout
}

function runLedger(state: string): void {
  spawnOk('migrations apply', [
    process.execPath, runnerPath, 'apply', '--candidate', 'a'.repeat(40),
    '--database', 'DB', '--local', '--persist-to', state, '--config', configPath,
  ])
}

/**
 * A state directory built once per content of `inputs` and reused afterwards.
 * Test files run in parallel workers: one builds, the others wait for it.
 */
export function snapshotState(name: string, inputs: string[], build: (state: string) => void): string {
  const hash = createHash('sha256').update(name)
  for (const path of [...inputs, join(repoRoot, 'node_modules', 'wrangler', 'package.json')]) hash.update(path).update(readFileSync(path))
  const cache = join(repoRoot, 'node_modules', '.cache', 'blogman-d1-states')
  const snapshot = join(cache, `${name}-${hash.digest('hex').slice(0, 32)}`)
  const building = `${snapshot}.building`
  mkdirSync(cache, { recursive: true })
  for (const deadline = Date.now() + 240_000; !existsSync(snapshot);) {
    try {
      mkdirSync(building)
    } catch {
      if (Date.now() > deadline) rmSync(building, { recursive: true, force: true })
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250)
      continue
    }
    try {
      build(building)
      renameSync(building, snapshot)
    } finally {
      rmSync(building, { recursive: true, force: true })
    }
  }
  return snapshot
}

/** True until something has written a local D1 into the state. */
export function isFreshState(state: string): boolean {
  return !existsSync(join(state, 'v3'))
}

export function copySnapshot(snapshot: string, state: string): void {
  cpSync(snapshot, state, { recursive: true })
}

function ledgerSnapshot(): string {
  const migrations = join(repoRoot, 'db', 'ledger-migrations')
  const inputs = [...readdirSync(migrations).sort().map((name) => join(migrations, name)), runnerPath, configPath]
  return snapshotState('ledger', inputs, runLedger)
}

/** Synchronous form for suites that drive the runner with spawnSync. */
export function applyLedgerSync(state: string): void {
  if (isFreshState(state)) copySnapshot(ledgerSnapshot(), state)
  else runLedger(state)
}

/** Migrate a state through the full ledger; a fresh state gets a copy of the cached result of the real runner. */
export async function applyLedger(state: string): Promise<void> {
  await closeState(state)
  if (isFreshState(state)) copySnapshot(ledgerSnapshot(), state)
  else runLedger(state)
}

/** The real D1 binding (workerd via Miniflare) over the state wrangler persists to. */
export async function openD1(state: string): Promise<D1Database> {
  let open = openStates.get(state)
  if (!open) {
    const mf = new Miniflare(convertV4MiniflareOptions({
      modules: true,
      script: 'export default { fetch() { return new Response("ok") } }',
      d1Databases: { DB: databaseId },
      resourcePersistencePath: join(state, 'v3'),
    }))
    open = { mf, db: (await mf.getD1Database('DB')) as D1Database }
    openStates.set(state, open)
  }
  return open.db
}

/** Run SQL (one or more statements); like `wrangler d1 execute --json`, the last entry holds the final statement's rows. */
export async function runD1(state: string, sql: string): Promise<D1Rows[]> {
  return [await (await openD1(state)).prepare(sql).all()]
}

export async function applyD1File(state: string, path: string): Promise<void> {
  await closeState(state)
  spawnOk('d1 execute --file', [
    wranglerPath, 'd1', 'execute', 'DB', '--local', '--persist-to', state, '--config', configPath, '--file', path, '--json',
  ])
}

export async function query<T>(state: string, sql: string): Promise<T[]> {
  return ((await runD1(state, sql)).at(-1)?.results || []) as T[]
}

export function literal(value: unknown): string {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return `'${String(value).replaceAll("'", "''")}'`
}
