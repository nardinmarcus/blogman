import React, { act, createElement as h, lazy, Suspense } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { JSDOM } from 'jsdom'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HomeClient, type HomeProps } from '@/components/HomeClient'
import { SiteHeader } from '@/components/SiteHeader'
import { ThemeManager } from '@/app/admin/(protected)/settings/ThemeManager'
import { SettingsManager } from '@/app/admin/(protected)/settings/SettingsManager'
import { detectRuntimeCapabilities } from '@/lib/runtime-capabilities'
import { THEME_OPTIONS } from '@/lib/appearance'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock('next/dynamic', () => ({
  default: (load: () => Promise<React.ComponentType<HomeProps>>) =>
    lazy(async () => ({ default: await load() })),
}))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.PropsWithChildren<{ href: string }>) => h('a', props, children) }))
vi.mock('@/components/SearchEntry', () => ({ SearchEntry: () => h('button', null, '搜索') }))
vi.mock('@/components/SiteFooter', () => ({ SiteFooter: () => h('footer') }))
vi.mock('@/components/Toast', () => ({ useToast: () => toast }))
vi.mock('@/app/admin/(protected)/settings/RuntimeStatusStrip', () => ({ RuntimeStatusStrip: () => null }))
vi.mock('@/app/admin/(protected)/settings/NavLinksEditor', () => ({ NavLinksEditor: () => null }))
vi.mock('@/app/admin/(protected)/settings/CustomJsEditor', () => ({ CustomJsEditor: () => null }))
vi.mock('@/app/admin/(protected)/settings/ThirdPartyPublishingManager', () => ({ ThirdPartyPublishingManager: () => null }))
vi.mock('@/app/admin/(protected)/settings/ModelsSettings', () => ({ ModelsSettings: () => null }))
vi.mock('@/app/admin/(protected)/settings/PromptsSettings', () => ({ PromptsSettings: () => null }))

let dom: JSDOM
let host: HTMLDivElement
let root: Root | undefined
let windowErrors: unknown[]
beforeEach(() => {
  root = undefined
  windowErrors = []
  dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost', runScripts: 'outside-only' })
  for (const [name, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator, history: dom.window.history, React, IS_REACT_ACT_ENVIRONMENT: true })) vi.stubGlobal(name, value)
  // Event handler errors must fail the test even when JSDOM only reports them.
  dom.window.addEventListener('error', event => { windowErrors.push(event.error ?? event.message) })
  window.localStorage.setItem('blogman_site_theme', 'terminal')
  document.documentElement.setAttribute('data-theme', 'terminal')
  toast.success.mockClear()
  toast.error.mockClear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  try {
    await act(async () => root?.unmount())
  } finally {
    dom?.window.close()
    vi.unstubAllGlobals()
  }
  expect(windowErrors, 'unexpected window errors').toEqual([])
})

const props: HomeProps = { initialTheme: 'default', posts: [], categories: [], navLinks: [], currentPage: 1, totalPages: 1, categorySlugMap: {} }
async function render(node: React.ReactNode) {
  await act(async () => { root!.render(h(Suspense, { fallback: 'loading' }, node)) })
  await vi.waitFor(async () => {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
    expect(host.textContent).not.toBe('loading')
  })
}
function expectNoThemeControl() {
  expect([...host.querySelectorAll('button')].some(button => button.textContent?.includes('主题'))).toBe(false)
  expect(host.textContent).toContain('搜索')
}

describe('#247 owner-controlled site theme', () => {
  it.each(THEME_OPTIONS)('renders $id without visitor controls or stored overrides', async ({ id }) => {
    await render(h(HomeClient, { ...props, initialTheme: id }))
    expectNoThemeControl()
    expect(Boolean(host.querySelector('.theme-home-refined'))).toBe(id === 'refined' || id === 'porcelain' || id === 'mist')
    expect(Boolean(host.querySelector('.theme-home-ink'))).toBe(id === 'ink')
    expect(Boolean(host.querySelector('.theme-home-editorial'))).toBe(id === 'editorial')
    expect(Boolean(host.querySelector('.theme-home-terminal'))).toBe(id === 'terminal')
    const before = host.innerHTML
    await act(async () => window.dispatchEvent(new dom.window.CustomEvent('blogman-theme-change', { detail: { theme: 'editorial' } })))
    expect(host.innerHTML).toBe(before)
  })

  it.each(THEME_OPTIONS)('keeps $id desktop and mobile navigation without a theme picker', async ({ id }) => {
    await render(h(SiteHeader, { initialTheme: id }))
    expectNoThemeControl()
    expect(host.textContent?.includes('namoo@blog:~$')).toBe(id === 'terminal')
    await act(async () => { (host.querySelector('[aria-label="打开菜单"]') as HTMLButtonElement).click() })
    expect(host.querySelector('[aria-label="关闭菜单"]')).not.toBeNull()
    expectNoThemeControl()
    expect(host.querySelector('a[href="/feed.xml"]')).not.toBeNull()
  })

  it('updates the homepage when server-provided theme changes', async () => {
    await render(h(HomeClient, { ...props, initialTheme: 'editorial' }))
    expect(host.querySelector('.theme-home-editorial')).not.toBeNull()
    await render(h(HomeClient, { ...props, initialTheme: 'default' }))
    expect(host.querySelector('.theme-home-editorial')).toBeNull()
    expect(host.querySelector('.theme-home-terminal')).toBeNull()
  })

  it('renders the ink home as a pinned lead plus a year-grouped index, leaving categories and RSS to the site header', async () => {
    const samplePosts: HomeProps['posts'] = [
      {
        id: 1,
        slug: 'latest-note',
        title: '最新一篇笔记',
        content: '',
        html: '',
        description: '普通文章摘要',
        category: '随笔',
        tags: ['写作'],
        status: 'published',
        password: null,
        is_pinned: 0,
        is_hidden: 0,
        cover_image: null,
        deleted_at: null,
        published_at: 1763683200,
        updated_at: 1763683200,
        view_count: 10,
      },
      {
        id: 2,
        slug: 'pinned-essay',
        title: '置顶文章标题',
        content: '',
        html: '',
        description: '置顶文章摘要',
        category: '工程',
        tags: ['Workers', 'D1'],
        status: 'published',
        password: null,
        is_pinned: 1,
        is_hidden: 0,
        cover_image: null,
        deleted_at: null,
        published_at: 1764288000,
        updated_at: 1764288000,
        view_count: 20,
      },
    ]
    await render(h(HomeClient, {
      ...props,
      initialTheme: 'ink',
      posts: samplePosts,
      categories: [
        { name: '工程', slug: 'engineering' },
        { name: '随笔', slug: 'essays' },
      ],
      navLinks: [{ label: '关于', url: '/about', openInNewTab: false }],
      categorySlugMap: { '工程': 'engineering', '随笔': 'essays' },
    }))
    expect(host.querySelector('.theme-home-ink')).not.toBeNull()
    expect(host.querySelector('.ink-lead-title')?.textContent).toContain('置顶文章标题')
    expect(host.querySelector('.ink-seal')?.textContent).toBe('工程')
    expect(host.querySelectorAll('.ink-post-row')).toHaveLength(1)
    expect(host.querySelector('.ink-post-title')?.textContent).toContain('最新一篇笔记')
    const meta = host.querySelector('.ink-post-row .ink-post-meta')
    expect(meta?.textContent).toBe('#写作随笔')
    expect(meta?.lastElementChild?.className).toBe('ink-post-chip')
    expect(host.querySelector('.ink-year-label')?.textContent).toBe('2025')
    expect(host.querySelector('.ink-post-date')?.textContent).toBe('11.21')
    expect(host.querySelector('aside')).toBeNull()
    expect(host.querySelector('main a[href="/feed.xml"]')).toBeNull()
    expect(host.querySelector('.site-header button[aria-expanded]')?.textContent).toContain('分类')
  })

  it('bootstrap leaves the server theme intact despite old local storage', () => {
    const layout = readFileSync('app/layout.tsx', 'utf8')
    expect(layout).toContain("data-theme={defaultTheme}")
    const script = layout.match(/const appearanceApplyScript = `([\s\S]*?)`/)![1]
      .replace('${JSON.stringify(FONT_CONFIG)}', '{}')
      .replace("${bodyFont || ''}", '')
    for (const { id } of THEME_OPTIONS) {
      document.documentElement.setAttribute('data-theme', id)
      dom.window.eval(script)
      expect(document.documentElement.getAttribute('data-theme')).toBe(id)
    }
  })

  it('retains all admin choices and delegates theme and body font selections independently', async () => {
    const onSelectTheme = vi.fn()
    const onSelectFont = vi.fn()
    await render(h(ThemeManager, { selectedTheme: 'default', selectedFont: 'default', themeSaving: false, fontSaving: false, onSelectTheme, onSelectFont }))
    expect(host.querySelectorAll('input[name="default-theme"]')).toHaveLength(THEME_OPTIONS.length)

    await act(async () => { (host.querySelector('input[value="editorial"]') as HTMLInputElement).click() })
    expect(onSelectTheme).toHaveBeenCalledWith('editorial')
    expect(onSelectFont).not.toHaveBeenCalled()

    await vi.waitFor(() => expect((host.querySelector('input[value="editorial"]') as HTMLInputElement).disabled).toBe(false))
    await act(async () => { (host.querySelector('input[value="serif"]') as HTMLInputElement).click() })
    expect(onSelectFont).toHaveBeenCalledWith('serif')
    expect(onSelectTheme).toHaveBeenCalledTimes(1)
  })

  it('restores the selected theme when persistence fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))
    await render(h(SettingsManager, {
      initialNavLinks: '', initialCustomJs: '', initialBodyFont: 'default', initialDefaultTheme: 'default',
      initialRuntimeCapabilities: detectRuntimeCapabilities(),
    }))
    await act(async () => { ([...host.querySelectorAll('button')] as HTMLButtonElement[]).find(button => button.textContent === '外观')!.click() })

    await act(async () => { (host.querySelector('input[value="editorial"]') as HTMLInputElement).click() })
    await vi.waitFor(() => {
      expect((host.querySelector('input[value="default"]') as HTMLInputElement).checked).toBe(true)
    })
  })

  it('persists and rolls back the theme independently from the body font', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    await render(h(SettingsManager, {
      initialNavLinks: '',
      initialCustomJs: '',
      initialBodyFont: 'default',
      initialDefaultTheme: 'default',
      initialRuntimeCapabilities: detectRuntimeCapabilities(),
    }))

    await act(async () => { ([...host.querySelectorAll('button')] as HTMLButtonElement[]).find((button) => button.textContent === '外观')!.click() })
    await act(async () => { (host.querySelector('input[value="porcelain"]') as HTMLInputElement).click() })

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenLastCalledWith('/api/admin/settings', expect.objectContaining({
      body: JSON.stringify({ key: 'default_theme', value: 'porcelain' }),
    }))
    expect(fetchMock.mock.calls.some(([, init]) => String((init as RequestInit).body).includes('body_font'))).toBe(false)

    await vi.waitFor(() => expect(toast.success).toHaveBeenCalled())
    const successOptions = toast.success.mock.calls[0][2]
    await act(async () => { successOptions.onClick() })

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(fetchMock).toHaveBeenLastCalledWith('/api/admin/settings', expect.objectContaining({
      body: JSON.stringify({ key: 'default_theme', value: 'default' }),
    }))
  })
})
