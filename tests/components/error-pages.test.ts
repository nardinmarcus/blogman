import React, { act, createElement as h } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RouteError from '@/app/error'
import GlobalError from '@/app/global-error'

vi.mock('next/link', () => ({ default: ({ children, ...props }: React.PropsWithChildren<{ href: string }>) => h('a', props, children) }))

const withDigest = Object.assign(new Error('boom'), { digest: '1032119872' })

describe('app/error', () => {
  let dom: JSDOM
  let root: Root
  beforeEach(() => {
    dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { url: 'http://localhost' })
    for (const [name, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator, React, IS_REACT_ACT_ENVIRONMENT: true })) vi.stubGlobal(name, value)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    root = createRoot(document.getElementById('host')!)
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    dom.window.close()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('offers 重试 and 返回首页, and shows the digest but never the message', async () => {
    const retry = vi.fn()
    await act(async () => root.render(h(RouteError, { error: withDigest, retry })))
    const text = document.body.textContent ?? ''
    expect(text).toContain('这一页出错了')
    expect(text).toContain('1032119872')
    expect(text).not.toContain('boom')
    expect(document.querySelector('a[href="/"]')?.textContent).toBe('返回首页')
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent === '重试')!
    await act(async () => button.click())
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('omits the digest line for client-thrown values', async () => {
    await act(async () => root.render(h(RouteError, { error: 'not an Error', retry: () => {} })))
    expect(document.body.textContent).not.toContain('错误编号')
  })
})

describe('app/global-error', () => {
  it('renders its own document with inline styles, since it replaces the root layout', () => {
    const html = renderToStaticMarkup(h(GlobalError, { error: withDigest, retry: () => {} }))
    expect(html).toMatch(/^<html lang="zh-CN">/)
    expect(html).toContain('<style>')
    expect(html).toContain('prefers-color-scheme: dark')
    expect(html).toContain('网站暂时出错了')
    expect(html).toContain('1032119872')
    expect(html).not.toContain('boom')
  })
})
