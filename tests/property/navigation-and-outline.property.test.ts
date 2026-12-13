/**
 * Property tests for implicit invariants of navigation and outline helpers:
 * - #60 login restore: the post-login target never leaves the site, however
 *   the browser's URL parser reads it.
 * - article outline: heading ids are unique, present in the returned HTML,
 *   and stable when the outline is built again from its own output.
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { buildArticleOutline, type ArticleOutlineItem } from '@/lib/article-outline'
import { LOGIN_FALLBACK_TARGET, safeRedirectTarget } from '@/lib/mobile-nav/login-restore'

const ORIGIN = 'https://blog.example'

describe('post-login redirect target (#60)', () => {
  // Characters the WHATWG URL parser strips or treats as separators, mixed with ordinary path text.
  const hostile = fc.array(
    fc.oneof(
      fc.constantFrom('/', '\\', '\t', '\n', '\r', ' ', '@', ':', '?', '#', '.', '%2f', '%5c', 'evil.example', 'https:', 'javascript:'),
      fc.string({ maxLength: 4 }),
    ),
    { maxLength: 8 },
  ).map((parts) => parts.join(''))
  const target = fc.oneof(fc.string(), fc.string({ unit: 'binary' }), hostile, hostile.map((rest) => `/${rest}`))

  it('always resolves on the site itself', () => {
    fc.assert(fc.property(target, (raw) => {
      const safe = safeRedirectTarget(raw)
      expect(safe.startsWith('/')).toBe(true)
      expect(new URL(safe, ORIGIN).origin).toBe(ORIGIN)
    }), { numRuns: 2000 })
  })

  it('regression: a tab or newline after the first slash used to reach another host', () => {
    for (const raw of ['/\t/evil.example', '/\n/evil.example', '/\r\\evil.example', '/\t\\evil.example/admin']) {
      expect(new URL(raw, ORIGIN).origin).not.toBe(ORIGIN)
      expect(safeRedirectTarget(raw)).toBe(LOGIN_FALLBACK_TARGET)
    }
  })

  it('keeps every ordinary same-site path and query unchanged', () => {
    const segment = fc.stringMatching(/^[A-Za-z0-9._~-]{1,8}$/)
    const path = fc.tuple(fc.array(segment, { minLength: 1, maxLength: 4 }), fc.array(fc.tuple(segment, segment), { maxLength: 3 }))
      .map(([segments, query]) => `/${segments.join('/')}${query.length ? `?${query.map(([k, v]) => `${k}=${v}`).join('&')}` : ''}`)
    fc.assert(fc.property(path, (raw) => {
      expect(safeRedirectTarget(raw)).toBe(raw)
    }))
  })
})

describe('article outline', () => {
  const title = fc.oneof(
    fc.constantFrom('a', 'a-2', 'a-3', 'a 2', 'A', '标题', '标题-2', 'section', 'section-2', '!'),
    fc.string({ maxLength: 6 }).map((text) => text.replace(/[<>&]/g, '')),
  ).filter((text) => text.trim() !== '') // a heading with no text is not an outline entry
  const heading = fc.tuple(fc.constantFrom(1, 2, 3), title, fc.option(fc.constantFrom('a', 'a-2', 'x', 'section'), { nil: undefined }))
    .map(([level, text, id]) => `<h${level}${id ? ` id="${id}"` : ''}>${text}</h${level}>`)
  const html = fc.array(fc.oneof(heading, fc.constant('<p>正文</p>')), { maxLength: 8 }).map((parts) => parts.join(''))

  const flatten = (items: ArticleOutlineItem[]): ArticleOutlineItem[] => items.flatMap((item) => [item, ...flatten(item.children)])

  it('gives every heading a distinct id that is present in the returned HTML', () => {
    fc.assert(fc.property(html, (source) => {
      const outline = buildArticleOutline(source)
      const ids = flatten(outline.items).map((item) => item.id)
      expect(new Set(ids).size).toBe(ids.length)
      const idsInHtml = [...outline.html.matchAll(/<h[1-3]\b[^>]*\sid="([^"]*)"/g)].map((match) => match[1])
      expect(idsInHtml.map((id) => id.replace(/&amp;/g, '&').replace(/&quot;/g, '"'))).toEqual(ids)
    }), { numRuns: 1000 })
  })

  it('regression: a heading whose own slug looks like a numbered duplicate used to collide', () => {
    const ids = flatten(buildArticleOutline('<h2>a-2</h2><h2>a</h2><h2>a</h2>').items).map((item) => item.id)
    expect(new Set(ids).size).toBe(3)
  })

  it('is stable when built again from its own output', () => {
    fc.assert(fc.property(html, (source) => {
      const first = buildArticleOutline(source)
      const second = buildArticleOutline(first.html)
      expect(second.html).toBe(first.html)
      expect(second.items).toEqual(first.items)
    }), { numRuns: 1000 })
  })

  it('nests each heading under the nearest earlier heading of a lower level', () => {
    fc.assert(fc.property(html, (source) => {
      const check = (items: ArticleOutlineItem[], parentLevel: number) => {
        for (const item of items) {
          expect(item.level).toBeGreaterThan(parentLevel)
          check(item.children, item.level)
        }
      }
      check(buildArticleOutline(source).items, 0)
    }))
  })
})
