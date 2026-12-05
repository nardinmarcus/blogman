import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function sources(dir: string, pattern: RegExp): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? sources(path, pattern) : pattern.test(path) ? [path] : []
  })
}

function offendingLines(roots: string[], pattern: RegExp, test: (line: string) => boolean) {
  return roots.flatMap(root => sources(root, pattern)).flatMap(file =>
    readFileSync(file, 'utf8').split('\n')
      .map((line, index) => ({ line, at: `${file}:${index + 1}` }))
      .filter(({ line }) => test(line))
      .map(({ at }) => at))
}

const UI = ['app', 'components', 'lib']
const UI_FILES = /\.(tsx?|css)$/

describe('design guardrails', () => {
  it('build every modal overlay through components/Dialog', () => {
    const overlays = offendingLines(UI, UI_FILES, line => /\bfixed inset-0\b/.test(line))
    expect(overlays.filter(at => !at.startsWith('components/Dialog.tsx:'))).toEqual([])
  })

  it('load no fonts or assets from Google hosts (unreachable for many readers)', () => {
    const google = /fonts\.googleapis\.com|fonts\.gstatic\.com|ajax\.googleapis\.com|next\/font\/google/
    expect(offendingLines([...UI, 'public'], /\.(tsx?|css|html)$/, line => google.test(line))).toEqual([])
  })

  it('use no gradient text', () => {
    expect(offendingLines(UI, UI_FILES, line => /\bbg-clip-text\b|background-clip:\s*text/.test(line))).toEqual([])
  })
})
