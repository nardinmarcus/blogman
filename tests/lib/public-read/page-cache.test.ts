import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { servePublicPage } from '@/lib/public-page-cache'
import { listPublicArticles } from '@/lib/public-read'
import { bootstrapState, createDatabase, query, splitSqlFile, teardownState } from '@/tests/lib/article-commands/helpers'
import { createFormalArticle } from '@/tests/lib/publish-revision/helpers'

const site = 'https://blog.example.test'
const state = mkdtempSync(join(tmpdir(), 'blogman-cache-'))
let db: D1Database
beforeAll(async () => {
  await bootstrapState(state)
  db = createDatabase()
  for (const sql of splitSqlFile('db/ledger-migrations/013_public_cache_generation.sql')) await query(sql)
}, 30000)
afterAll(async () => {
  await teardownState()
  rmSync(state, { recursive: true, force: true })
})

function html(page = 'home', extra = '') {
  return new Response(`<html><main data-public-page="${page}">${extra}</main></html>`, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' },
  })
}

function fixture() {
  const entries = new Map<string, Response>()
  const cache = {
    match: vi.fn(async (key: RequestInfo | URL) => entries.get(String((key as Request).url))?.clone()),
    put: vi.fn(async (key: RequestInfo | URL, response: Response) => {
      entries.set((key as Request).url, response)
    }),
  }
  const render = vi.fn(async (req: Request, env: CloudflareEnv) => (void env, html(req.url === site + '/' ? 'home' : 'article')))
  async function fetchPage(path: string, init?: RequestInit, build = 'build1', database = db) {
    const tasks: Promise<unknown>[] = []
    const result = await servePublicPage(new Request(new URL(path, site), init),
      { DB: database, NEXT_PUBLIC_SITE_URL: site }, { waitUntil: task => tasks.push(task) },
      build, render, async () => cache)
    await Promise.all(tasks)
    return result
  }
  return { cache, render, fetchPage }
}

describe('Worker public page cache', () => {
  it('renders anonymously, keeps the client private, and never reuses a previous build', async () => {
    const { cache, render, fetchPage } = fixture()
    const miss = await fetchPage('/', { headers: { 'x-forwarded-host': 'other.test', 'x-middleware-rewrite': '/admin' } })
    expect(miss.headers.get('X-Blog-Cache')).toBe('MISS')
    expect(render.mock.calls[0][0].headers.has('x-forwarded-host')).toBe(false)
    expect(render.mock.calls[0][0].headers.has('x-middleware-rewrite')).toBe(false)
    const hit = await fetchPage('/')
    expect(hit.headers.get('X-Blog-Cache')).toBe('HIT')
    expect(hit.headers.get('Cache-Control')).toBe('private, no-store')
    expect(await hit.text()).toBe(await miss.text())
    expect(cache.put).toHaveBeenCalledTimes(1)
    expect(render).toHaveBeenCalledTimes(1)
    expect((await fetchPage('/', {}, 'build2')).headers.get('X-Blog-Cache')).toBe('MISS')
  })

  it('separates bot metadata from streamed HTML and bypasses cookies even on a warm URL', async () => {
    const { fetchPage, cache } = fixture()
    await fetchPage('/')
    const bot = { headers: { 'user-agent': 'Twitterbot/1.0' } }
    expect((await fetchPage('/', bot)).headers.get('X-Blog-Cache')).toBe('MISS')
    expect((await fetchPage('/', bot)).headers.get('X-Blog-Cache')).toBe('HIT')
    const loggedIn = await fetchPage('/', { headers: { cookie: 'session=1' } })
    expect(loggedIn.headers.has('X-Blog-Cache')).toBe(false)
    expect(cache.put).toHaveBeenCalledTimes(2)
  })

  it('bypasses both lookup and storage for private, variant and non-canonical requests', async () => {
    const { cache, fetchPage } = fixture()
    for (const path of ['/admin', '/admin/login', '/editor', '/api/admin/session', '/search',
      '/?preview=1', '/?pwd=secret', '/?_rsc=1', '/?page=2', 'https://other.test/', '/missing']) {
      await fetchPage(path)
    }
    for (const name of ['cookie', 'authorization', 'next-action', 'next-router-state-tree', 'rsc', 'range', 'x-prerender-revalidate']) {
      await fetchPage('/', { headers: { [name]: '1' } })
    }
    await fetchPage('/', { method: 'POST' })
    await fetchPage('/', { method: 'HEAD' })
    expect(cache.match).not.toHaveBeenCalled()
    expect(cache.put).not.toHaveBeenCalled()
  })

  it('rotates on first publication, content, settings, category and address changes', async () => {
    const { fetchPage } = fixture()
    const status = async (path: string) => (await fetchPage(path)).headers.get('X-Blog-Cache')
    expect(await status('/')).toBe('MISS')
    expect(await status('/')).toBe('HIT')
    const { articleId } = await createFormalArticle('public-post')
    expect(await status('/')).toBe('MISS')
    expect(await status('/public-post')).toBe('MISS')
    expect(await status('/public-post')).toBe('HIT')
    for (const sql of [
      `UPDATE article_versions SET snapshot_json=json_set(snapshot_json,'$.fields.title','updated') WHERE article_id=${articleId}`,
      "INSERT OR REPLACE INTO site_settings(key,value) VALUES('default_theme','ink')",
      "INSERT INTO categories(name,slug) VALUES('new','new')",
    ]) {
      await query(sql)
      expect(await status('/')).toBe('MISS')
      expect(await status('/public-post')).toBe('MISS')
    }
    await query(`UPDATE article_slug_addresses SET kind='historical' WHERE article_id=${articleId}`)
    expect(await status('/public-post')).toBeNull()
    expect(await status('/')).toBe('MISS')
  })

  it('uses latest management fields and excludes protected, hidden, deleted, candidate and offline posts', async () => {
    const { articleId } = await createFormalArticle('visibility')
    const { fetchPage, cache } = fixture()
    await fetchPage('/visibility')
    expect((await fetchPage('/visibility')).headers.get('X-Blog-Cache')).toBe('HIT')
    await query(`INSERT INTO article_versions(article_id,version,operation_id,snapshot_json,content_snapshot_sha256)
      SELECT article_id,2,'lock',json_set(snapshot_json,'$.fields.password','protected'),content_snapshot_sha256
      FROM article_versions WHERE article_id=${articleId}`)
    const bypass = async () => expect((await fetchPage('/visibility')).headers.has('X-Blog-Cache')).toBe(false)
    await bypass()
    for (const patch of ['{"password":null,"is_hidden":1}', '{"is_hidden":0,"deleted_at":1}']) {
      await query(`UPDATE article_versions SET snapshot_json=json_patch(snapshot_json,'{"fields":${patch}}')
        WHERE article_id=${articleId} AND version=2`)
      await bypass()
    }
    await query(`DELETE FROM article_versions WHERE article_id=${articleId} AND version=2`)
    await query(`UPDATE formal_publications SET lifecycle='unpublished' WHERE article_id=${articleId}`)
    await bypass()
    await query(`UPDATE formal_publications SET lifecycle='published' WHERE article_id=${articleId}`)
    await query(`UPDATE article_slug_addresses SET kind='candidate' WHERE article_id=${articleId}`)
    await bypass()
    expect(cache.match).toHaveBeenCalledTimes(2)
    expect(cache.put).toHaveBeenCalledTimes(1)
  })

  it('does not store partial, error, redirect, flight, or cookie responses or a concurrent edit', async () => {
    const { fetchPage, cache, render } = fixture()
    const cookie = html()
    cookie.headers.set('Set-Cookie', 'session=1')
    for (const response of [cookie, new Response('failure', { status: 503 }), Response.redirect(site),
      new Response('flight', { headers: { 'content-type': 'text/x-component' } }),
      new Response('<main data-public-page="home">', { headers: { 'content-type': 'text/html' } }),
      html('other'), html('home', 'NEXT_HTTP_ERROR_FALLBACK'), html('home', 'NEXT_REDIRECT')]) {
      render.mockResolvedValueOnce(response)
      await fetchPage('/')
    }
    render.mockImplementationOnce(async () => {
      await query("INSERT INTO categories(name,slug) VALUES('concurrent','concurrent')")
      return html()
    })
    await fetchPage('/')
    expect(cache.put).not.toHaveBeenCalled()
  })

  it('falls back without replaying a stale entry if the database or cache fails', async () => {
    const { fetchPage, cache, render } = fixture()
    await fetchPage('/')
    const offline = { prepare() { throw Error('offline') } } as unknown as D1Database
    await fetchPage('/', {}, 'build1', offline)
    cache.match.mockRejectedValueOnce(Error('cache unavailable'))
    await fetchPage('/')
    expect(render).toHaveBeenCalledTimes(3)
    expect(cache.put).toHaveBeenCalledTimes(1)
  })

  it('serves but never stores a page rendered with defaults after a failed read', async () => {
    const { fetchPage, cache, render } = fixture()
    // The header and settings readers swallow faults and fall back like this.
    render.mockImplementationOnce(async (_req, env) => {
      await env.DB!.prepare('SELECT value FROM missing_table WHERE key = ?').bind('x').first().catch(() => null)
      return html()
    })
    expect((await fetchPage('/')).headers.get('X-Blog-Cache')).toBe('MISS')
    expect(cache.put).not.toHaveBeenCalled()

    render.mockImplementationOnce(async (_req, env) => {
      const db = env.DB!
      const [row] = await db.batch<{ n: number }>([db.prepare('SELECT ? AS n').bind(7)])
      return html('home', String(row.results[0].n))
    })
    expect(await (await fetchPage('/')).text()).toContain('>7<')
    expect(cache.put).toHaveBeenCalledTimes(1)
  })

  it('projects card metadata without bodies and keeps HTML for RSS', async () => {
    await createFormalArticle('projection', 'title', 'long body')
    const read = async (mode: 'card' | 'feed' | 'full') =>
      (await listPublicArticles(db, {}, mode)).find(post => post.slug === 'projection')
    const full = await read('full')
    expect(full).toMatchObject({ title: 'title', content: 'long body', html: '<p>long body</p>' })
    expect(await read('card')).toEqual({ ...full, content: '', html: '' })
    expect(await read('feed')).toEqual({ ...full, content: '' })
  })
})
