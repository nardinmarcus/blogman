import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import { describe, expect, it } from 'vitest'

// Docs may only point at things that exist: a stale path or script name is a
// claim the code no longer backs. Fix the doc (or delete the claim), not this test.
const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).trim().split('\n')
const docs = tracked.filter(path => path.endsWith('.md'))
const trackedSet = new Set(tracked)

function exists(path: string): boolean {
  const clean = normalize(path).replace(/\/$/, '')
  if (clean.includes('*')) {
    const pattern = new RegExp(`^${clean.split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}$`)
    return tracked.some(file => pattern.test(file))
  }
  return trackedSet.has(clean) || tracked.some(file => file.startsWith(`${clean}/`))
}

function nearestScripts(doc: string): Record<string, string> {
  for (let dir = dirname(doc); ; dir = dirname(dir)) {
    const manifest = join(dir, 'package.json')
    if (existsSync(manifest)) return JSON.parse(readFileSync(manifest, 'utf8')).scripts ?? {}
    if (dir === '.' || dir === '/') return {}
  }
}

// A path segment may be a Next route group `(name)` or dynamic segment `[name]`.
const SEGMENT = String.raw`(?:[\w.*-]|\[[\w.]+\]|\([\w-]+\))+`
const REPO_PATH = new RegExp(String.raw`(?<![\w/.~@-])((?:app|lib|components|tests|scripts|db|docs|public|ecosystem|\.github)(?:/${SEGMENT})+/?)`, 'g')
const LINK = /\]\(([^)\s]+)\)/g

describe('agent and contributor docs', () => {
  it('reference only paths that exist', () => {
    const missing = docs.flatMap(doc => {
      const prose = readFileSync(doc, 'utf8').replace(/^```[\s\S]*?^```/gm, '')
      const paths = [...prose.matchAll(REPO_PATH)].map(match => match[1].replace(/\.$/, ''))
      const links = [...prose.matchAll(LINK)].map(match => match[1].split('#')[0])
        .filter(target => target && !/^[a-z]+:/i.test(target))
        .map(target => join(dirname(doc), target))
      return [...paths, ...links].filter(path => !exists(path)).map(path => `${doc}: ${path}`)
    })
    expect(missing).toEqual([])
  })

  it('name only npm scripts that exist', () => {
    const missing = docs.flatMap(doc => {
      const scripts = nearestScripts(doc)
      return [...readFileSync(doc, 'utf8').matchAll(/\bnpm run ([\w:-]+)/g)]
        .map(match => match[1])
        .filter(name => !(name in scripts))
        .map(name => `${doc}: npm run ${name}`)
    })
    expect(missing).toEqual([])
  })
})
