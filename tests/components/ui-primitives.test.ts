import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Button, buttonClass } from '@/components/ui/Button'
import { FIELD_CLASS, Input, Select, Textarea } from '@/components/ui/Field'

describe('Button', () => {
  it('defaults to a non-submitting secondary md button', () => {
    const html = renderToStaticMarkup(h(Button, null, '取消'))
    expect(html).toContain('type="button"')
    expect(html).toContain('border-[var(--editor-line)]')
    expect(html).toContain('px-4 py-2')
  })

  it('keeps an explicit submit type and native props', () => {
    const html = renderToStaticMarkup(h(Button, { variant: 'primary', size: 'sm', type: 'submit', disabled: true }, '确认'))
    expect(html).toContain('type="submit"')
    expect(html).toContain('disabled=""')
    expect(html).toContain('text-[var(--editor-accent-ink)]')
    expect(html).toContain('px-3 py-1.5')
  })

  it('exposes the same styling for links', () => {
    expect(buttonClass({ variant: 'danger', className: 'w-full' })).toMatch(/bg-danger .*text-on-status .*w-full$/)
  })
})

describe('Field', () => {
  it('gives inputs, textareas and selects the one field style plus layout extras', () => {
    expect(renderToStaticMarkup(h(Input, { id: 'a', className: 'flex-1' }))).toContain(`class="${FIELD_CLASS} flex-1"`)
    expect(renderToStaticMarkup(h(Textarea, { rows: 3 }))).toContain(`class="${FIELD_CLASS}"`)
    expect(renderToStaticMarkup(h(Select, null, h('option', null, '一')))).toMatch(/^<select class="[^"]*focus:border-\[var\(--editor-accent\)\]/)
  })
})
