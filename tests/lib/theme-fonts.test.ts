import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { THEME_DEFINITIONS } from '@/lib/themes'

const PUBLIC = join(process.cwd(), 'public')
const resources = [...new Map(THEME_DEFINITIONS.flatMap((theme) => theme.fontResources).map((r) => [r.href, r])).values()]

// #300 — Google Fonts is slow or unreachable for many readers; theme fonts are self-hosted.
describe('theme font resources', () => {
  it('are local stylesheets that exist under public/', () => {
    expect(resources.length).toBeGreaterThan(0)
    for (const { href } of resources) {
      expect(href).toMatch(/^\/fonts\//)
      expect(existsSync(join(PUBLIC, href))).toBe(true)
    }
  })

  it('reference only local font files that exist, next to their OFL licence', () => {
    for (const { href } of resources) {
      const css = readFileSync(join(PUBLIC, href), 'utf8')
      const urls = [...css.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1])
      expect(urls.length).toBeGreaterThan(0)
      expect(css).not.toMatch(/https?:\/\//)
      for (const url of new Set(urls)) expect(existsSync(join(PUBLIC, url))).toBe(true)
      expect(existsSync(join(PUBLIC, href.slice(0, href.lastIndexOf('/')), 'OFL.txt'))).toBe(true)
    }
  })
})
