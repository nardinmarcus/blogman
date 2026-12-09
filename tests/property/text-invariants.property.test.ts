/**
 * Property tests for invariants behind past text-handling fixes:
 * - #288 slugs: normalized slugs are canonical; auto slugs are already canonical.
 * - 7f83141 FTS5 quoting: any user query is a valid MATCH argument.
 * - 7a68ed4 WeChat digest: bounded by code points, never splits a character.
 * - 492377e summaries: auto descriptions are bounded and recognised as auto.
 */
import { createRequire } from 'node:module'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  autoPostSlug,
  buildAutoDescription,
  extractMarkdownDescription,
  isAutoDescription,
  normalizePostSlug,
  slugLookupCandidates,
} from '@/lib/post-utils'
import { toFtsPhrase } from '@/lib/public-read/search'
import { trimWechatDigest, WECHAT_DIGEST_MAX_LENGTH } from '@/lib/wechat-publish-defaults'

// node:sqlite ships with Node 22, but the repo's @types/node (v20) has no types for it.
interface SqliteStatement {
  run(...params: unknown[]): unknown
  all(...params: unknown[]): Array<Record<string, unknown>>
}
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as {
  DatabaseSync: new (path: string) => { exec(sql: string): void; prepare(sql: string): SqliteStatement }
}

const anyText = fc.oneof(
  fc.string(),
  fc.string({ unit: 'grapheme' }),
  fc.string({ unit: 'binary' }),
)

const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

describe('slugs (#288)', () => {
  it('normalizePostSlug yields a canonical slug and is idempotent', () => {
    fc.assert(fc.property(anyText, (raw) => {
      const slug = normalizePostSlug(raw)
      expect(slug).toMatch(/^(?:[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?)?$/)
      expect(slug).not.toMatch(/--|__/)
      expect(normalizePostSlug(slug)).toBe(slug)
    }))
  })

  it('auto slugs are already canonical', () => {
    const date = fc.date({ min: new Date('1970-01-01T00:00:00Z'), max: new Date('9999-12-31T23:59:59Z'), noInvalidDate: true })
    fc.assert(fc.property(date, (now) => {
      const slug = autoPostSlug(now)
      expect(normalizePostSlug(slug)).toBe(slug)
      expect(slug).toMatch(/^\d{4}-\d{2}-\d{2}-[0-9a-z]{6}$/)
    }))
  })

  it('lookup candidates try the stored form first, then the canonical form, with no empties or duplicates', () => {
    fc.assert(fc.property(anyText, (raw) => {
      const candidates = slugLookupCandidates(raw)
      expect(new Set(candidates).size).toBe(candidates.length)
      expect(candidates.every(Boolean)).toBe(true)
      if (raw.trim()) expect(candidates[0]).toBe(raw.trim())
      const canonical = normalizePostSlug(raw)
      if (canonical) expect(candidates).toContain(canonical)
    }))
  })
})

describe('FTS5 query quoting (7f83141)', () => {
  const db = new DatabaseSync(':memory:')
  // Same definition as db/ledger-migrations/008_canonical_article_schema.sql.
  db.exec('CREATE VIRTUAL TABLE article_fts USING fts5(title, content)')
  db.prepare('INSERT INTO article_fts (rowid, title, content) VALUES (1, ?, ?)').run('in 2026: 12 steps', 'title "quoted" body')
  const match = db.prepare('SELECT rowid FROM article_fts WHERE article_fts MATCH ?')

  it('every non-blank user query is a syntactically valid MATCH argument', () => {
    fc.assert(fc.property(anyText.filter((q) => q.trim() !== ''), (query) => {
      expect(() => match.all(toFtsPhrase(query))).not.toThrow()
    }), { numRuns: 500 })
  })

  it('regression: NUL in the query used to raise "unterminated string"', () => {
    expect(() => match.all(toFtsPhrase('\u0000'))).not.toThrow()
    expect(() => match.all(toFtsPhrase('a\u0000"b'))).not.toThrow()
  })

  it('a query that is a substring phrase of the title still matches it', () => {
    expect(match.all(toFtsPhrase('2026: 12')).map((row) => row.rowid)).toEqual([1])
  })
})

describe('WeChat digest (7a68ed4)', () => {
  it('is a trimmed prefix bounded in code points and never splits a character', () => {
    fc.assert(fc.property(anyText, fc.integer({ min: 0, max: 200 }), (input, max) => {
      const digest = trimWechatDigest(input, max)
      expect(Array.from(digest).length).toBeLessThanOrEqual(max)
      expect(input.trim().startsWith(digest)).toBe(true)
      expect(digest).not.toMatch(LONE_SURROGATE)
    }))
  })

  it('leaves digests within the default limit untouched', () => {
    fc.assert(fc.property(fc.string({ unit: 'binary', maxLength: WECHAT_DIGEST_MAX_LENGTH }), (input) => {
      expect(trimWechatDigest(input)).toBe(input.trim())
    }))
  })
})

describe('auto descriptions (492377e)', () => {
  const markdown = fc.array(
    fc.oneof(anyText, fc.constantFrom('# 标题', '> 引用', '- 项目', '```\ncode\n```', '| a | b |\n| --- | --- |', '。', '!')),
    { maxLength: 8 },
  ).map((parts) => parts.join('\n\n'))
  const maxLength = fc.integer({ min: 1, max: 200 })

  it('buildAutoDescription is bounded and never leaves a broken character', () => {
    fc.assert(fc.property(markdown, maxLength, (source, max) => {
      const description = buildAutoDescription(source, max)
      expect(description.length).toBeLessThanOrEqual(max)
      expect(description).not.toMatch(LONE_SURROGATE)
    }), { numRuns: 500 })
  })

  it('regression: truncation used to cut an astral character in half', () => {
    expect(buildAutoDescription('\u{10000}', 1)).toBe('')
    expect(extractMarkdownDescription('---\ndescription: ¡\u{10000}\u{10000}\n---\n', 4)).toBe('¡\u{10000}')
  })

  it('a generated description is recognised as auto, so publishing may refresh it', () => {
    fc.assert(fc.property(markdown, (source) => {
      const description = buildAutoDescription(source)
      if (description) expect(isAutoDescription(description, source)).toBe(true)
    }))
  })

  it('frontmatter summaries are bounded and never leave a broken character', () => {
    const frontmatter = fc.tuple(fc.constantFrom('description', 'summary', 'excerpt', 'abstract'), anyText, maxLength)
    fc.assert(fc.property(frontmatter, ([key, value, max]) => {
      const source = `---\n${key}: ${value.replace(/\r?\n/g, ' ')}\n---\n\nbody`
      const description = extractMarkdownDescription(source, max)
      expect(description.length).toBeLessThanOrEqual(max)
      expect(description).not.toMatch(LONE_SURROGATE)
    }), { numRuns: 500 })
  })
})
