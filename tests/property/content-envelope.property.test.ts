/**
 * Property tests for implicit invariants of the canonical content envelope,
 * on the path production uses (Markdown → envelope → HTML and hashes):
 * - any Markdown text is accepted; the result is already in canonical form;
 * - the snapshot hash depends on content only, not on key order;
 * - rendered HTML carries no executable markup, whatever the Markdown says.
 */
import fc from 'fast-check'
import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { contentSnapshotHash, normalizeDocument, parse, renderHtml, toCanonicalJson } from '@/lib/content-envelope'
import type { TiptapJSONDocument } from '@/lib/content-envelope'

const fragment = fc.oneof(
  fc.string(),
  fc.string({ unit: 'grapheme' }),
  fc.constantFrom(
    '# 标题', '## h2', '> 引用', '- 项', '1. 项', '- [x] 任务', '---', '```', '```js', '~~~', '    code', '',
    '| a | b |', '| --- | :-: |', '**粗**', '*斜*', '~~删~~', '`码`', '[链](https://example.com "t")', '![图](/a.png "t")',
    '<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '[x](javascript:alert(1))', '[x](data:text/html,<script>1</script>)',
    '<a href="javascript:alert(1)">x</a>', '"><svg onload=alert(1)>', 'https://example.com/?a="><b>', '&lt;script&gt;', '\\', '  ',
  ),
)
const markdown = fc.array(fragment, { maxLength: 10 }).chain((parts) =>
  fc.array(fc.constantFrom('\n', '\n\n', ' ', ''), { minLength: parts.length, maxLength: parts.length })
    .map((separators) => parts.map((part, index) => part + separators[index]).join('')))

function shuffleKeys(value: unknown, order: number[]): unknown {
  if (Array.isArray(value)) return value.map((item) => shuffleKeys(item, order))
  if (value === null || typeof value !== 'object') return value
  const keys = Object.keys(value)
  const rotated = keys.map((key, index) => [key, order[index % order.length]] as const).sort((a, b) => a[1] - b[1])
  return Object.fromEntries(rotated.map(([key]) => [key, shuffleKeys((value as Record<string, unknown>)[key], order)]))
}

describe('content envelope from Markdown', () => {
  // Known exception, kept on purpose: a code block holding only blank lines keeps an
  // empty text node. Removing it would change content_snapshot_sha256 for stored
  // versions, which the publish kernels compare against.
  const withoutBlankCodeBlocks = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(withoutBlankCodeBlocks)
    if (value === null || typeof value !== 'object') return value
    const node = value as { type?: string; content?: Array<{ text?: string }> }
    if (node.type === 'codeBlock' && node.content?.length === 1 && node.content[0].text === '') {
      return Object.fromEntries(Object.entries(node).filter(([key]) => key !== 'content'))
    }
    return Object.fromEntries(Object.entries(node).map(([key, child]) => [key, withoutBlankCodeBlocks(child)]))
  }

  it('accepts any Markdown and yields a document that is already canonical', () => {
    fc.assert(fc.property(markdown, (source) => {
      const envelope = parse({ markdown: source })
      expect(toCanonicalJson(normalizeDocument(envelope.normalized)))
        .toBe(toCanonicalJson(withoutBlankCodeBlocks(envelope.normalized) as TiptapJSONDocument))
    }), { numRuns: 1000 })
  })

  it('known counterexample: a fence holding only blank lines is not canonical after one pass', () => {
    const envelope = parse({ markdown: '```\n\n\n```' })
    expect(envelope.normalized.content).toEqual([{ type: 'codeBlock', content: [{ type: 'text', text: '' }] }])
    expect(normalizeDocument(envelope.normalized).content).toEqual([{ type: 'codeBlock' }])
  })

  it('hashes content, not representation: key order and outer whitespace do not matter', () => {
    fc.assert(fc.property(markdown, fc.array(fc.nat(100), { minLength: 1, maxLength: 5 }), (source, order) => {
      const envelope = parse({ markdown: source })
      const hash = contentSnapshotHash(envelope)
      expect(hash).toMatch(/^[0-9a-f]{64}$/)
      const reordered = { ...envelope, normalized: shuffleKeys(envelope.normalized, order) as TiptapJSONDocument }
      expect(contentSnapshotHash(reordered)).toBe(hash)
      expect(contentSnapshotHash(parse({ markdown: `\n\n${source}\n\n` }))).toBe(hash)
    }), { numRuns: 500 })
  })

  it('renders HTML with no executable markup', { timeout: 60_000 }, () => {
    const { document } = new JSDOM('').window
    fc.assert(fc.property(markdown, (source) => {
      document.body.innerHTML = renderHtml(parse({ markdown: source }))
      expect(document.querySelectorAll('script, iframe, object, embed, svg, style, link, meta, base, form').length).toBe(0)
      for (const element of document.body.querySelectorAll('*')) {
        for (const attribute of element.attributes) {
          expect(attribute.name.startsWith('on')).toBe(false)
          if (attribute.name === 'href' || attribute.name === 'src') {
            expect(attribute.value.replace(/[\u0000-\u0020]/g, '')).not.toMatch(/^(javascript|vbscript|data:text\/html)/i)
          }
        }
      }
    }), { numRuns: 500 })
  })
})
