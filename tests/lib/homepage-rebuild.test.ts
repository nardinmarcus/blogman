import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_HOMEPAGE_REPO,
  HOMEPAGE_REBUILD_EVENT,
  sendHomepageRebuild,
  triggerHomepageRebuild,
} from '@/lib/homepage-rebuild'

describe('sendHomepageRebuild', () => {
  it('skips without a token and makes no request', async () => {
    const fetchImpl = vi.fn()
    expect(await sendHomepageRebuild({}, fetchImpl as unknown as typeof fetch)).toBe('skipped')
    expect(await sendHomepageRebuild(undefined, fetchImpl as unknown as typeof fetch)).toBe('skipped')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('posts a blog-published dispatch to the homepage repo', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 204 }))
    const outcome = await sendHomepageRebuild(
      { HOMEPAGE_DISPATCH_TOKEN: ' tok ' },
      fetchImpl as unknown as typeof fetch,
    )
    expect(outcome).toBe('sent')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(`https://api.github.com/repos/${DEFAULT_HOMEPAGE_REPO}/dispatches`)
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok')
    expect(JSON.parse(init.body as string)).toEqual({ event_type: HOMEPAGE_REBUILD_EVENT })
    expect(HOMEPAGE_REBUILD_EVENT).toBe('blog-published')
  })

  it('honours a repo override and rejects a malformed one', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 204 }))
    await sendHomepageRebuild(
      { HOMEPAGE_DISPATCH_TOKEN: 'tok', HOMEPAGE_DISPATCH_REPO: 'someone/site' },
      fetchImpl as unknown as typeof fetch,
    )
    expect((fetchImpl.mock.calls[0] as unknown as [string])[0]).toBe('https://api.github.com/repos/someone/site/dispatches')

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const outcome = await sendHomepageRebuild(
      { HOMEPAGE_DISPATCH_TOKEN: 'tok', HOMEPAGE_DISPATCH_REPO: 'not a repo' },
      fetchImpl as unknown as typeof fetch,
    )
    expect(outcome).toBe('skipped')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('reports failure without throwing on an error status or network error', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const badStatus = vi.fn(async () => new Response('nope', { status: 401 }))
    expect(await sendHomepageRebuild({ HOMEPAGE_DISPATCH_TOKEN: 'tok' }, badStatus as unknown as typeof fetch)).toBe('failed')
    const network = vi.fn(async () => {
      throw new Error('offline')
    })
    expect(await sendHomepageRebuild({ HOMEPAGE_DISPATCH_TOKEN: 'tok' }, network as unknown as typeof fetch)).toBe('failed')
    warn.mockRestore()
  })
})

describe('triggerHomepageRebuild', () => {
  it('does nothing when the token is unset', async () => {
    const waitUntil = vi.fn()
    await triggerHomepageRebuild({}, { waitUntil })
    expect(waitUntil).not.toHaveBeenCalled()
  })

  it('hands the dispatch to waitUntil when the Worker context has one', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))
    const waitUntil = vi.fn()
    await triggerHomepageRebuild({ HOMEPAGE_DISPATCH_TOKEN: 'tok' }, { waitUntil })
    expect(waitUntil).toHaveBeenCalledTimes(1)
    await waitUntil.mock.calls[0][0]
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    fetchSpy.mockRestore()
  })
})
