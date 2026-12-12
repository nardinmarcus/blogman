import React, { act, createElement as h } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { JSDOM } from 'jsdom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let currentPathname = '/admin/posts'
const pushMock = vi.fn()
const refreshMock = vi.fn()

vi.mock('next/navigation', () => ({
  usePathname: () => currentPathname,
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}))

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    onClick,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    h(
      'a',
      {
        href,
        ...props,
        onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
          event.preventDefault()
          onClick?.(event)
        },
      },
      children,
    ),
}))

import { AdminSidebar } from '@/components/AdminSidebar'

let dom: JSDOM
let host: HTMLDivElement
let root: Root
let mediaListeners: Array<(e: MediaQueryListEvent) => void>

beforeEach(() => {
  currentPathname = '/admin/posts'
  pushMock.mockReset()
  refreshMock.mockReset()
  mediaListeners = []

  dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost' })
  Object.defineProperty(dom.window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: (_event: string, listener: (e: MediaQueryListEvent) => void) => {
        mediaListeners.push(listener)
      },
      removeEventListener: (_event: string, listener: (e: MediaQueryListEvent) => void) => {
        mediaListeners = mediaListeners.filter((item) => item !== listener)
      },
    })),
  })

  for (const [name, value] of Object.entries({
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    React,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    vi.stubGlobal(name, value)
  }

  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  dom.window.close()
  vi.unstubAllGlobals()
})

async function renderSidebar() {
  await act(async () => root.render(h(AdminSidebar)))
}

const openButton = () => document.querySelector('button[aria-label="打开导航菜单"]') as HTMLButtonElement
const closeButton = () => document.querySelector('button[aria-label="关闭导航菜单"]') as HTMLButtonElement | null
const drawerDialog = () => document.querySelector('dialog[data-placement="left"]') as HTMLDialogElement | null

describe('AdminSidebar mobile drawer', () => {
  it('opens the left drawer on mobile trigger click and renders all navigation items', async () => {
    await renderSidebar()

    expect(drawerDialog()).toBeNull()
    expect(openButton().getAttribute('aria-expanded')).toBe('false')

    await act(async () => {
      openButton().click()
    })

    const dialog = drawerDialog()
    expect(dialog).not.toBeNull()
    expect(dialog?.open).toBe(true)
    expect(openButton().getAttribute('aria-expanded')).toBe('true')
    expect(dialog?.textContent).toContain('写文章')
    expect(dialog?.textContent).toContain('文章')
    expect(dialog?.textContent).toContain('分类')
    expect(dialog?.textContent).toContain('设置')
    expect(dialog?.textContent).toContain('查看博客')
    expect(dialog?.textContent).toContain('退出登录')
  })

  it('closes via close button, Escape, backdrop click, nav click, and desktop resize', async () => {
    await renderSidebar()

    // Close button
    await act(async () => openButton().click())
    expect(drawerDialog()).not.toBeNull()
    await act(async () => closeButton()?.click())
    expect(drawerDialog()).toBeNull()

    // Escape key
    await act(async () => openButton().click())
    await act(async () => {
      drawerDialog()?.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    })
    expect(drawerDialog()).toBeNull()

    // Backdrop click
    await act(async () => openButton().click())
    await act(async () => {
      const dialog = drawerDialog()!
      dialog.dispatchEvent(new window.Event('pointerdown', { bubbles: true }))
      dialog.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    })
    expect(drawerDialog()).toBeNull()

    // Clicking a nav link inside the drawer
    await act(async () => openButton().click())
    await act(async () => {
      const link = drawerDialog()?.querySelector('a[href="/admin/categories"]') as HTMLAnchorElement
      link.click()
    })
    expect(drawerDialog()).toBeNull()

    // Viewport resize into desktop breakpoint
    await act(async () => openButton().click())
    expect(drawerDialog()).not.toBeNull()
    await act(async () => {
      for (const listener of mediaListeners) {
        listener({ matches: true } as MediaQueryListEvent)
      }
    })
    expect(drawerDialog()).toBeNull()
  })
})
