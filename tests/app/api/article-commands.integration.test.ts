/**
 * B2-04 — /api/article-commands against the real kernel + shared in-process D1
 * (issue #27).
 *
 * Proves the D1 verification the ticket asks for: repeated save / conflict
 * never inflate the version count, and the conflict "server version" read
 * (GET) returns the current identity + snapshot. Uses the same shared Miniflare
 * adapter as the B2-03 kernel tests — zero wrangler CLI spawns during execution.
 */

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  bootstrapState,
  createDatabase,
  query,
  teardownState,
} from '@/tests/lib/article-commands/helpers'

const mocks = vi.hoisted(() => ({
  getRouteContextWithDb: vi.fn(),
  ensureAuthenticatedRequest: vi.fn(),
  parseJsonBody: vi.fn(),
  enqueueBackgroundJob: vi.fn(),
}))

vi.mock('@/lib/server/route-helpers', () => ({
  ensureAuthenticatedRequest: mocks.ensureAuthenticatedRequest,
  getRouteContextWithDb: mocks.getRouteContextWithDb,
  jsonError: (message: string, status = 500) => Response.json({ error: message }, { status }),
  jsonOk: (data: unknown, status = 200) => Response.json(data, { status }),
  parseJsonBody: mocks.parseJsonBody,
}))

vi.mock('@/lib/background-jobs', () => ({
  enqueueBackgroundJob: mocks.enqueueBackgroundJob,
  aiProcessPostOperationId: (postRef: number, version: number) =>
    `ai:process-post:${postRef}:v${version}`,
}))

import { GET, POST } from '@/app/api/article-commands/route'
import { create as createArticle } from '@/lib/article-commands'

let state: string
const cleanup: string[] = []

beforeAll(async () => {
  state = mkdtempSync(join(tmpdir(), 'blogman-b204-route-'))
  cleanup.push(state)
  await bootstrapState(state)
}, 300_000)

afterAll(async () => {
  await teardownState()
  for (const dir of cleanup) rmSync(dir, { recursive: true, force: true })
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getRouteContextWithDb.mockResolvedValue({
    ok: true,
    env: {},
    db: createDatabase(),
    ctx: { waitUntil: vi.fn() },
  })
  mocks.ensureAuthenticatedRequest.mockResolvedValue(null)
  mocks.enqueueBackgroundJob.mockResolvedValue(undefined)
})

let seq = 0
function fresh(prefix: string): string {
  seq += 1
  return `${prefix}-${Date.now()}-${seq}`
}

function snapshot(slug: string, title: string) {
  return { slug, title, content: '正文', html: '<p>正文</p>', status: 'draft' }
}

async function versions(articleId: number): Promise<Array<{ version: number; operation_id: string }>> {
  return query<{ version: number; operation_id: string }>(
    `SELECT version, operation_id FROM article_versions WHERE article_id = ${articleId} ORDER BY version`,
  )
}

describe('app/api/article-commands — real kernel + D1', { timeout: 600_000 }, () => {
  it('create → save → replay → conflict; replay/conflict never inflate versions', async () => {
    const slug = fresh('slug')
    const creationId = fresh('create-id')

    // create (version 1)
    mocks.parseJsonBody.mockResolvedValue({
      action: 'create',
      creationId,
      snapshot: snapshot(slug, '第一版'),
    })
    const created = (await (await POST({} as never)).json()) as {
      outcome: string
      articleId: number
      version: number
      slug?: string
    }
    expect(created.outcome).toBe('created')
    expect(created.version).toBe(1)
    const articleId = created.articleId

    // save to version 2
    mocks.parseJsonBody.mockResolvedValue({
      action: 'save',
      articleId,
      expectedVersion: 1,
      operationId: 'op-1',
      snapshot: snapshot(slug, '第二版'),
    })
    const applied = (await (await POST({} as never)).json()) as { outcome: string; version: number }
    expect(applied.outcome).toBe('applied')
    expect(applied.version).toBe(2)

    // replay the SAME operation id → replayed, no new version
    mocks.parseJsonBody.mockResolvedValue({
      action: 'save',
      articleId,
      expectedVersion: 2,
      operationId: 'op-1',
      snapshot: snapshot(slug, '第二版'),
    })
    const replayed = (await (await POST({} as never)).json()) as { outcome: string; version: number }
    expect(replayed.outcome).toBe('replayed')
    expect(replayed.version).toBe(2)

    // stale expected version → conflict, zero writes
    mocks.parseJsonBody.mockResolvedValue({
      action: 'save',
      articleId,
      expectedVersion: 1,
      operationId: 'op-2',
      snapshot: snapshot(slug, '第三版'),
    })
    const conflict = (await (await POST({} as never)).json()) as {
      outcome: string
      expectedVersion: number
      serverVersion: number
    }
    expect(conflict.outcome).toBe('conflict')
    expect(conflict.expectedVersion).toBe(1)
    expect(conflict.serverVersion).toBe(2)

    // D1: exactly [1, 2] — replay + conflict added nothing
    expect((await versions(articleId)).map((r) => r.version)).toEqual([1, 2])
    const count = (await query<{ n: number }>(`SELECT COUNT(*) AS n FROM article_versions WHERE article_id = ${articleId}`)).at(-1)?.n
    expect(count).toBe(2)

    // GET returns the current identity + latest server snapshot (冲突“服务器版”)
    const got = (await (await GET(new Request(`http://localhost/api/article-commands?articleId=${articleId}`) as never)).json()) as {
      articleId: number
      version: number
      snapshot: { title: string; status: string }
    }
    expect(got.articleId).toBe(articleId)
    expect(got.version).toBe(2)
    expect(got.snapshot.title).toBe('第二版')
  })

  it('publishTemp transitions draft<->published and GET resolves by slug', async () => {
    const slug = fresh('pslug')
    const creationId = fresh('pcreate')
    mocks.parseJsonBody.mockResolvedValue({
      action: 'create',
      creationId,
      snapshot: snapshot(slug, '草稿'),
    })
    const created = (await (await POST({} as never)).json()) as { articleId: number; version: number }
    const articleId = created.articleId

    mocks.parseJsonBody.mockResolvedValue({
      action: 'publishTemp',
      articleId,
      expectedVersion: 1,
      currentStatus: 'draft',
      operationId: 'op-pub-1',
      status: 'published',
    })
    const pub = (await (await POST({} as never)).json()) as { outcome: string; version: number; publishedAt: number | null }
    expect(pub.outcome).toBe('applied')
    expect(pub.version).toBe(2)
    expect(pub.publishedAt).toBeTypeOf('number') // first publish -> now

    const got = (await (await GET(new Request(`http://localhost/api/article-commands?slug=${encodeURIComponent(slug)}`) as never)).json()) as {
      articleId: number
      version: number
      snapshot: { status: string }
    }
    expect(got.articleId).toBe(articleId)
    expect(got.version).toBe(2)
    expect(got.snapshot.status).toBe('published')
  })

  it('cache/index projection failure never changes the core save result (只读投影失败回滚不影响版本事实)', async () => {
    const slug = fresh('cacheslug')
    const creationId = fresh('cachecreate')
    mocks.parseJsonBody.mockResolvedValue({
      action: 'create',
      creationId,
      snapshot: snapshot(slug, '缓存失败前'),
    })
    const created = (await (await POST({} as never)).json()) as { articleId: number; version: number }
    const articleId = created.articleId
    expect(created.version).toBe(1)

    // The out-of-transaction background enqueue blows up — but the version
    // fact must still land: core result is applied and the failure is recorded.
    mocks.enqueueBackgroundJob.mockRejectedValueOnce(new Error('queue unavailable'))
    mocks.parseJsonBody.mockResolvedValue({
      action: 'save',
      articleId,
      expectedVersion: 1,
      operationId: 'op-cache-1',
      snapshot: snapshot(slug, '缓存失败后'),
    })
    const applied = (await (await POST({} as never)).json()) as {
      outcome: string
      version: number
      projectionFailures?: string[]
    }
    expect(applied.outcome).toBe('applied')
    expect(applied.version).toBe(2)
    expect(applied.projectionFailures).toEqual(expect.arrayContaining([expect.stringContaining('queue unavailable')]))

    // D1 still holds exactly [1, 2] — the failed projection added nothing.
    expect((await versions(articleId)).map((r) => r.version)).toEqual([1, 2])
  })

  it('article-level command (setHidden) appends a version snapshot through the route; public canonical read sees it (#234-02)', async () => {
    const slug = fresh('pin-slug')
    const creationId = fresh('pin-create')
    mocks.parseJsonBody.mockResolvedValue({
      action: 'create',
      creationId,
      snapshot: snapshot(slug, '置顶前'),
    })
    const created = (await (await POST({} as never)).json()) as { articleId: number; version: number }
    expect(created.version).toBe(1)
    const articleId = created.articleId

    mocks.parseJsonBody.mockResolvedValue({
      action: 'setHidden',
      slug,
      articleId,
      expectedVersion: 1,
      operationId: 'op-hide-d1',
      is_hidden: 1,
    })
    const outcome = (await (await POST({} as never)).json()) as { outcome: string; version: number }
    expect(outcome.outcome).toBe('applied')
    expect(outcome.version).toBe(2) // hide advances the immutable version

    // D1: exactly [1, 2] — the hide appended its own snapshot.
    expect((await versions(articleId)).map((r) => r.version)).toEqual([1, 2])

    // The public/canonical read path (latest snapshot) sees the hidden state immediately.
    const got = (await (await GET(new Request(`http://localhost/api/article-commands?slug=${encodeURIComponent(slug)}`) as never)).json()) as {
      version: number
      snapshot: { isHidden: number }
    }
    expect(got.version).toBe(2)
    expect(got.snapshot.isHidden).toBe(1)

    // A stale article-level request (旧请求) is rejected as a conflict.
    mocks.parseJsonBody.mockResolvedValue({
      action: 'setHidden',
      slug,
      articleId,
      expectedVersion: 0, // stale
      operationId: 'op-hide-stale',
      is_hidden: 1,
    })
    const conflict = (await (await POST({} as never)).json()) as { outcome: string; serverVersion: number }
    expect(conflict.outcome).toBe('conflict')
    expect(conflict.serverVersion).toBe(2)
    expect((await versions(articleId)).map((r) => r.version)).toEqual([1, 2])
  })

  // #288 — auto slugs used to be `${date}-${nanoid(6)}` (mixed case) while every
  // admin lookup lowercases, so such articles could not be targeted at all.
  it('a blank editor create gets a lowercase auto slug (#288)', async () => {
    mocks.parseJsonBody.mockResolvedValue({ action: 'create', creationId: fresh('auto-slug'), snapshot: snapshot('', '无 slug') })
    const created = (await (await POST({} as never)).json()) as { outcome: string; slug?: string }
    expect(created.outcome).toBe('created')
    expect(created.slug).toMatch(/^\d{4}-\d{2}-\d{2}-[0-9a-z]{6}$/)
  })

  it('article-level commands, GET and editor saves keep working on a legacy mixed-case slug (#288)', async () => {
    const slug = `2026-11-30-${fresh('MiXeD').replace(/[^0-9A-Za-z]/g, '')}`
    const created = await createArticle(createDatabase(), {
      creationId: fresh('mixed-create'),
      snapshot: { ...snapshot(slug, '旧文章'), description: null, category: null, tags: null, status: 'draft', password: null, is_pinned: 0, is_hidden: 0, cover_image: null, deleted_at: null, published_at: null, updated_at: null },
    }) as { articleId: number; version: number }
    const articleId = created.articleId

    mocks.parseJsonBody.mockResolvedValue({ action: 'setPassword', slug, articleId, expectedVersion: 1, operationId: fresh('op-pw'), password: 'AB12' })
    const pw = (await (await POST({} as never)).json()) as { outcome: string; version: number }
    expect(pw.outcome).toBe('applied')
    expect(pw.version).toBe(2)

    const got = (await (await GET(new Request(`http://localhost/api/article-commands?slug=${encodeURIComponent(slug)}`) as never)).json()) as { articleId: number | null }
    expect(got.articleId).toBe(articleId)

    // The editor sends the slug through the route, which lowercases it; the
    // save must keep the stored address instead of queueing a new lowercase one.
    mocks.parseJsonBody.mockResolvedValue({ action: 'save', articleId, expectedVersion: 2, operationId: fresh('op-save'), snapshot: snapshot(slug, '旧文章 改') })
    const saved = (await (await POST({} as never)).json()) as { outcome: string; slug?: string }
    expect(saved.outcome).toBe('applied')
    expect(saved.slug).toBe(slug)
    const addresses = await query<{ slug: string }>(`SELECT slug FROM article_slug_addresses WHERE article_id = ${articleId}`)
    expect(addresses.map(row => row.slug)).toEqual([slug])
  })

  // #296 — editors never send pin state (the route fills 0); a save must not unpin.
  it('an editor save keeps the pin set by the article-level command', async () => {
    const slug = fresh('keep-pin')
    mocks.parseJsonBody.mockResolvedValue({ action: 'create', creationId: fresh('keep-pin-create'), snapshot: snapshot(slug, '置顶草稿') })
    const created = (await (await POST({} as never)).json()) as { articleId: number }
    mocks.parseJsonBody.mockResolvedValue({ action: 'setPinned', slug, articleId: created.articleId, expectedVersion: 1, operationId: fresh('keep-pin-pin'), is_pinned: 1 })
    expect(((await (await POST({} as never)).json()) as { outcome: string }).outcome).toBe('applied')

    mocks.parseJsonBody.mockResolvedValue({ action: 'save', articleId: created.articleId, expectedVersion: 2, operationId: fresh('keep-pin-save'), snapshot: snapshot(slug, '置顶草稿 改') })
    expect(((await (await POST({} as never)).json()) as { outcome: string }).outcome).toBe('applied')
    const [latest] = await query<{ pinned: number }>(
      `SELECT json_extract(snapshot_json, '$.fields.is_pinned') AS pinned FROM article_versions WHERE article_id = ${created.articleId} ORDER BY version DESC LIMIT 1`,
    )
    expect(latest.pinned).toBe(1)
  })
})
