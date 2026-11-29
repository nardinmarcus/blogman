import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { resolveDeployMode } from '../../scripts/open-next-deploy-mode.mjs'

const repoRoot = process.cwd()
const scriptPath = join(repoRoot, 'scripts', 'open-next-deploy-mode.mjs')
const directories: string[] = []

function dummyConfig() {
  return {
    default: { override: { incrementalCache: 'dummy', tagCache: 'dummy' } },
    middleware: { override: { incrementalCache: 'dummy', tagCache: 'dummy' } },
    cloudflare: { useWorkerdCondition: true },
  }
}

function runCli(configSource: string | null) {
  const directory = mkdtempSync(join(tmpdir(), 'blogman-deploy-mode-'))
  directories.push(directory)
  if (configSource !== null) {
    mkdirSync(join(directory, '.open-next', '.build'), { recursive: true })
    writeFileSync(join(directory, '.open-next', '.build', 'open-next.config.mjs'), configSource)
  }
  return spawnSync(process.execPath, [scriptPath], { cwd: directory, encoding: 'utf8' })
}

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true })
})

describe('OpenNext deploy mode', () => {
  it('uploads with Wrangler only when nothing needs the OpenNext deploy preparation', () => {
    expect(resolveDeployMode(dummyConfig())).toBe('wrangler')
  })

  it.each([
    ['an incremental cache', (c: ReturnType<typeof dummyConfig>) => { c.default.override.incrementalCache = 'r2' }],
    ['a tag cache', (c: ReturnType<typeof dummyConfig>) => { c.default.override.tagCache = 'd1' }],
    ['a middleware cache', (c: ReturnType<typeof dummyConfig>) => { c.middleware.override.incrementalCache = 'kv' }],
    ['a cache factory', (c: ReturnType<typeof dummyConfig>) => {
      (c.default.override as Record<string, unknown>).incrementalCache = () => ({ name: 'dummy' })
    }],
    ['skew protection', (c: ReturnType<typeof dummyConfig>) => {
      (c.cloudflare as Record<string, unknown>).skewProtection = { enabled: true }
    }],
  ])('keeps the full OpenNext deploy for %s', (_label, mutate) => {
    const config = dummyConfig()
    mutate(config)
    expect(resolveDeployMode(config)).toBe('open-next')
  })

  it.each([undefined, null, {}, { default: {} }, { default: { override: { incrementalCache: 'dummy' } } }])(
    'keeps the full OpenNext deploy for an unreadable config %#',
    (config) => {
      expect(resolveDeployMode(config)).toBe('open-next')
    },
  )

  it('prints the mode for the compiled config and falls back when it is missing or broken', () => {
    const compiled = `export default ${JSON.stringify(dummyConfig())}\n`
    expect(runCli(compiled).stdout.trim()).toBe('wrangler')
    expect(runCli(null).stdout.trim()).toBe('open-next')
    expect(runCli('export default (\n').stdout.trim()).toBe('open-next')
  })

  it('deploy applies migrations first, then picks the upload path from the compiled config', () => {
    const script = readFileSync(join(repoRoot, 'scripts', 'cf-deploy.sh'), 'utf8')
    const migrationPosition = script.indexOf('scripts/migrations.mjs" apply')
    const modePosition = script.indexOf('open-next-deploy-mode.mjs')

    expect(modePosition).toBeGreaterThan(migrationPosition)
    expect(script).toContain('OPEN_NEXT_DEPLOY=true npx wrangler deploy -c "${CONFIG_PATH}"')
    expect(script).toContain('npx opennextjs-cloudflare deploy -c "${CONFIG_PATH}"')
  })
})
