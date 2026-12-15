import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? sources(path) : /\.tsx?$/.test(path) ? [path] : []
  })
}

const appSources = () => ['app', 'lib'].flatMap(sources).concat('next.config.ts', 'worker.ts')

// Password, hidden and unpublish state must apply on the next request.
// Define invalidation and access-control semantics before changing any of this.
describe('public reads', () => {
  it('are never cached across requests', () => {
    const crossRequestCache = /\bunstable_cache\b|['"]use cache(:[a-z]+)?['"]|\bcacheLife\(|\bcacheTag\(/
    const offending = appSources().flatMap(file =>
      readFileSync(file, 'utf8').split('\n')
        .map((line, index) => ({ line, at: `${file}:${index + 1}` }))
        .filter(({ line }) => crossRequestCache.test(line))
        .map(({ at }) => at))
    expect(offending).toEqual([])
  })

  it('keep the OpenNext incremental cache off, so page `revalidate` exports stay inert', () => {
    // With the default (dummy) cache, production article pages measure `no-store`.
    expect(readFileSync('open-next.config.ts', 'utf8')).not.toMatch(/incrementalCache|tagCache|queue\s*:/)
  })

  it('send shared-cache headers only from the reviewed responses', () => {
    const sharedCache = /s-maxage|stale-while-revalidate|public,\s*max-age=[1-9]|export const revalidate\s*=\s*[1-9]/
    const reviewed = [
      'app/[slug]/page.tsx', // revalidate: inert, see above
      'app/api/images/[...key]/route.ts', // content-addressed R2 keys
      'app/api/settings/appearance/route.ts', // site-wide theme, 60 s
      'app/api/settings/font/route.ts', // site-wide font, 60 s
      'app/api/uploads/route.ts', // R2 object metadata for new image keys
      'app/category/[slug]/page.tsx', // revalidate: inert, see above
      'app/feed.xml/route.ts', // public posts only, 1 h
      'app/page.tsx', // revalidate: inert, see above
      'lib/ai-image.ts', // R2 object metadata for new image keys
      'lib/ai-post-generators.ts', // R2 object metadata for new image keys
    ]
    const found = appSources().filter(file => sharedCache.test(readFileSync(file, 'utf8'))).sort()
    expect(found).toEqual(reviewed)
  })
})

describe('static assets', () => {
  // Workers static assets default to `max-age=0, must-revalidate`; only
  // content-hashed paths may be `immutable`.
  const rules = readFileSync('public/_headers', 'utf8').split(/\n(?=\S)/).map(block => {
    const [path, ...headers] = block.trim().split('\n')
    return { path, cacheControl: headers.find(line => /cache-control:/i.test(line)) ?? '' }
  })

  it('give every public/ asset directory a cache rule', () => {
    const directories = readdirSync('public').filter(name => statSync(join('public', name)).isDirectory())
    const uncached = directories.filter(name => !rules.some(rule => rule.path === `/${name}/*` && /max-age=[1-9]/.test(rule.cacheControl)))
    expect(uncached).toEqual([])
  })

  it('mark only hashed Next output immutable', () => {
    expect(rules.filter(rule => /immutable/.test(rule.cacheControl)).map(rule => rule.path)).toEqual(['/_next/static/*'])
  })
})
