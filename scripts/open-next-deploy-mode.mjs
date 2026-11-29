#!/usr/bin/env node

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const NOOP_CACHE = 'dummy'

export function resolveDeployMode(config) {
  const overrides = [config?.default?.override, config?.middleware?.override]
  const cachesAreNoop = overrides.every(
    (override) => override?.incrementalCache === NOOP_CACHE && override?.tagCache === NOOP_CACHE,
  )
  const skewProtection = config?.cloudflare?.skewProtection?.enabled === true
  return cachesAreNoop && !skewProtection ? 'wrangler' : 'open-next'
}

async function main() {
  const configPath = join(process.cwd(), '.open-next', '.build', 'open-next.config.mjs')
  let mode = 'open-next'
  if (existsSync(configPath)) {
    try {
      mode = resolveDeployMode((await import(pathToFileURL(configPath).href)).default)
    } catch {
      mode = 'open-next'
    }
  }
  process.stdout.write(`${mode}\n`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
