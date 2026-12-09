/**
 * Property tests for invariants behind past identity and rendering fixes:
 * - d2beb4d / #245 hydration: public dates are computed in Asia/Shanghai,
 *   independent of the process time zone, and all formatters agree.
 * - #50 source identity: URL canonicalization is idempotent and ignores
 *   structural noise (fragments, tracking params, param order).
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { formatDate, formatDateCompact, formatDateShort, formatYear } from '@/lib/public-date'
import { normalizeSourceUrl } from '@/lib/source-identity/url'

// Asia/Shanghai has had a fixed +08:00 offset since 1991.
const SHANGHAI_OFFSET_SECONDS = 8 * 3600
const timestamp = fc.integer({ min: 694224000 /* 1992-01-01 */, max: 4102444800 /* 2100-01-01 */ })

describe('public dates (#245)', () => {
  it('compact date equals the Shanghai calendar day', () => {
    fc.assert(fc.property(timestamp, (ts) => {
      const expected = new Date((ts + SHANGHAI_OFFSET_SECONDS) * 1000).toISOString().slice(0, 10)
      expect(formatDateCompact(ts)).toBe(expected)
    }), { numRuns: 500 })
  })

  it('all public formatters agree on the same calendar day', () => {
    fc.assert(fc.property(timestamp, (ts) => {
      const [year, month, day] = formatDateCompact(ts).split('-')
      expect(formatYear(ts)).toBe(Number(year))
      expect(formatDateShort(ts)).toBe(`${month}.${day}`)
      expect(formatDate(ts)).toBe(`${Number(year)}年${Number(month)}月${Number(day)}日`)
    }), { numRuns: 300 })
  })
})

describe('source URL identity (#50)', () => {
  const trackingKey = fc.constantFrom('utm_source', 'utm_medium', 'UTM_Campaign', 'fbclid', 'gclid', 'ref', 'spm')
  const paramKey = fc.stringMatching(/^[a-z][a-z0-9]{0,6}$/).filter((key) => !/^(utm_|ref$|spm$)/i.test(key))
  const param = fc.tuple(paramKey, fc.string({ maxLength: 8 }))

  it('canonicalization is idempotent', () => {
    fc.assert(fc.property(fc.webUrl({ withQueryParameters: true, withFragments: true }), (raw) => {
      const first = normalizeSourceUrl(raw)
      if (!first) return
      expect(normalizeSourceUrl(first.canonicalUrl)).toEqual(first)
    }), { numRuns: 500 })
  })

  it('fragments, tracking params and param order do not change identity', () => {
    fc.assert(fc.property(
      fc.webUrl({ withQueryParameters: false, withFragments: false }),
      fc.array(param, { maxLength: 4 }),
      fc.array(fc.tuple(trackingKey, fc.string({ maxLength: 8 })), { maxLength: 3 }),
      fc.string({ maxLength: 8 }),
      (base, params, tracking, fragment) => {
        const plain = new URL(base)
        for (const [key, value] of params) plain.searchParams.append(key, value)
        const noisy = new URL(base)
        for (const [key, value] of [...tracking, ...[...params].reverse()]) noisy.searchParams.append(key, value)
        noisy.hash = fragment
        const a = normalizeSourceUrl(plain.toString())
        const b = normalizeSourceUrl(noisy.toString())
        expect(a).not.toBeNull()
        // Reordering only swaps distinct keys; equal keys keep relative order in sort().
        const distinctKeys = new Set(params.map(([key]) => key)).size === params.length
        if (distinctKeys) expect(b).toEqual(a)
      },
    ), { numRuns: 500 })
  })
})
