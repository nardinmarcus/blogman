import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync('app/globals.css', 'utf8')

function luminance(hex: string) {
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(1 + i, 3 + i), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// Every block that defines a full surface palette: base themes, their dark
// variants and the fixed-light admin workbench.
const themes = [...css.matchAll(/(\[data-theme[^{]*)\{([^}]*)\}/g)]
  .map(([, selector, body]) => ({
    selector: selector.replace(/\s+/g, ' ').trim(),
    tokens: Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map(m => [m[1], m[2]])),
  }))
  .filter(theme => theme.tokens.background && theme.tokens['editor-panel'])

const STATUS = ['status-success', 'status-warning', 'status-danger', 'status-info'] as const
const TEXT_ON_SURFACE = ['editor-ink', 'editor-muted', 'stone-gray', 'editor-accent', 'editor-link', ...STATUS] as const

describe('theme token contrast (WCAG AA, 4.5:1)', () => {
  it('covers every theme block', () => {
    expect(themes.length).toBeGreaterThanOrEqual(9)
  })

  for (const { selector, tokens } of themes) {
    it(selector, () => {
      const failures: string[] = []
      for (const text of TEXT_ON_SURFACE) {
        for (const surface of ['background', 'editor-panel']) {
          const ratio = contrast(tokens[text], tokens[surface])
          if (ratio < 4.5) failures.push(`${text} on ${surface}: ${ratio.toFixed(2)}`)
        }
      }
      const onAccent = contrast(tokens['editor-accent-ink'], tokens['editor-accent'])
      if (onAccent < 4.5) failures.push(`editor-accent-ink on editor-accent: ${onAccent.toFixed(2)}`)
      for (const status of STATUS) {
        const onFill = contrast(tokens['status-on'], tokens[status])
        if (onFill < 4.5) failures.push(`status-on on ${status}: ${onFill.toFixed(2)}`)
      }
      expect(failures).toEqual([])
    })
  }
})

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? sources(path) : path.endsWith('.tsx') ? [path] : []
  })
}

function offendingLines(test: (line: string) => boolean) {
  return ['app', 'components', 'lib'].flatMap(sources).flatMap(file =>
    readFileSync(file, 'utf8').split('\n')
      .map((line, index) => ({ line, at: `${file}:${index + 1}` }))
      .filter(({ line }) => test(line))
      .map(({ at }) => at))
}

describe('theme-following colours in components', () => {
  it('use status tokens instead of the Tailwind palette', () => {
    expect(offendingLines(line => /\b(bg|text|border|ring)-(emerald|green|rose|red|amber|orange|yellow|sky|blue|violet|gray|slate|zinc|neutral)-\d{2,3}\b/.test(line))).toEqual([])
  })

  it('use surface tokens instead of white', () => {
    expect(offendingLines(line => /\bbg-white\b/.test(line))).toEqual([])
  })
})

describe('accent fills', () => {
  it('put --editor-accent-ink, not white, on --editor-accent', () => {
    expect(offendingLines(line => /(?<!hover:)bg-\[var\(--editor-accent\)\](?!\/)/.test(line) && /\btext-white\b/.test(line))).toEqual([])
  })
})
