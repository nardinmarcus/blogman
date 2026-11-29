import React, { act, createElement as h, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { JSDOM } from 'jsdom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Dialog, DialogHeader } from '@/components/Dialog'
import { Modal } from '@/components/Modal'
import { SaveConflictDialog } from '@/components/SaveConflictDialog'

let dom: JSDOM
let host: HTMLDivElement
let root: Root
beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost' })
  for (const [name, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator, React, IS_REACT_ACT_ENVIRONMENT: true })) vi.stubGlobal(name, value)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  dom.window.close()
  vi.unstubAllGlobals()
})

async function render(node: React.ReactNode) {
  await act(async () => root.render(node))
}
const dialog = () => document.querySelector('dialog') as HTMLDialogElement
async function press(target: Element, key: string) {
  await act(async () => { target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) })
}
async function clickBackdrop(target: Element, downOn: Element = target) {
  await act(async () => {
    downOn.dispatchEvent(new window.Event('pointerdown', { bubbles: true }))
    target.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
  })
}

function Basic({ onClose, dismissible }: { onClose: () => void; dismissible?: boolean }) {
  return h(Dialog, { open: true, onClose, dismissible, children: [h(DialogHeader, { key: 'header', title: '标题', onClose }), h('p', { key: 'body' }, '正文')] })
}

describe('Dialog', () => {
  it('renders nothing while closed', async () => {
    await render(h(Dialog, { open: false, onClose: () => {}, children: '内容' }))
    expect(dialog()).toBeNull()
  })

  it('is a labelled modal dialog', async () => {
    await render(h(Basic, { onClose: () => {} }))
    const el = dialog()
    expect(el.open).toBe(true)
    expect(document.getElementById(el.getAttribute('aria-labelledby')!)?.textContent).toBe('标题')
  })

  it('uses an explicit label when there is no visible title', async () => {
    await render(h(Dialog, { open: true, onClose: () => {}, label: '搜索文章', children: h('input') }))
    expect(dialog().getAttribute('aria-label')).toBe('搜索文章')
    expect(dialog().hasAttribute('aria-labelledby')).toBe(false)
  })

  it('closes on Escape without leaking it to document shortcuts', async () => {
    const onClose = vi.fn()
    const documentKeys = vi.fn()
    document.addEventListener('keydown', documentKeys)
    await render(h(Basic, { onClose }))
    await press(dialog().querySelector('p')!, 'Escape')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(documentKeys).not.toHaveBeenCalled()
  })

  it('closes on a backdrop press but not on a press inside the panel', async () => {
    const onClose = vi.fn()
    await render(h(Basic, { onClose }))
    const panel = dialog().querySelector('p')!
    await clickBackdrop(panel)
    // A drag that starts in the panel and ends on the backdrop is not a dismissal.
    await clickBackdrop(dialog(), panel)
    expect(onClose).not.toHaveBeenCalled()
    await clickBackdrop(dialog())
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ignores Escape and backdrop when not dismissible', async () => {
    const onClose = vi.fn()
    await render(h(Basic, { onClose, dismissible: false }))
    await press(dialog(), 'Escape')
    await clickBackdrop(dialog())
    expect(onClose).not.toHaveBeenCalled()
  })

  it('opens with showModal, closes natively on unmount, and syncs a browser-forced close', async () => {
    const proto = window.HTMLDialogElement.prototype as HTMLDialogElement & Record<string, unknown>
    proto.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', '') }
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new window.Event('close'))
    }
    const onClose = vi.fn()
    function Harness() {
      const [open, setOpen] = useState(true)
      return h(Dialog, { open, onClose: () => { onClose(); setOpen(false) }, children: '内容' })
    }
    await render(h(Harness))
    expect(dialog().open).toBe(true)
    await act(async () => { dialog().close() })
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(dialog()).toBeNull()
  })
})

describe('Modal', () => {
  it('starts destructive confirmations on the cancel button', async () => {
    await render(h(Modal, { isOpen: true, onClose: () => {}, onConfirm: () => {}, title: '删除', type: 'danger' }))
    expect(document.activeElement?.textContent).toBe('取消')
  })
})

describe('SaveConflictDialog', () => {
  it('is a forced choice that Escape cannot dismiss', async () => {
    const onAdoptServer = vi.fn()
    await render(h(SaveConflictDialog, { open: true, serverVersion: 7, serverTitle: '旧标题', localInputKept: true, onAdoptServer, onResubmitLocal: () => {}, onSaveAsNew: () => {} }))
    await press(dialog(), 'Escape')
    expect(dialog()).not.toBeNull()
    expect(dialog().textContent).toContain('服务器版本 7 · 《旧标题》）。本机输入已保留，自动保存已暂停')
    const adopt = [...dialog().querySelectorAll('button')].find(b => b.textContent?.includes('采用服务器版本'))!
    await act(async () => { adopt.click() })
    expect(onAdoptServer).toHaveBeenCalledTimes(1)
  })
})

describe('Dialog effect re-run', () => {
  it('survives a StrictMode effect cleanup and re-run', async () => {
    const proto = window.HTMLDialogElement.prototype as HTMLDialogElement & Record<string, unknown>
    proto.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', '') }
    // Real browsers dispatch `close` as a queued task, after the effect has already reopened the dialog.
    const DomEvent = window.Event
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      setTimeout(() => this.dispatchEvent(new DomEvent('close')), 0)
    }
    const onClose = vi.fn()
    await render(h(React.StrictMode, null, h(Dialog, { open: true, onClose, children: '内容' })))
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
    expect(dialog().open).toBe(true)
    expect(onClose).not.toHaveBeenCalled()
  })
})
