import { getBotType } from 'next/dist/shared/lib/router/utils/is-bot'
import { CANONICAL_LATEST_JOIN, discoveryConditions } from './public-read/canon'

type Page = 'home' | 'article' | 'category' | 'feed' | 'sitemap' | 'robots'
type PageCache = Pick<Cache, 'match' | 'put'>
type Context = { waitUntil(promise: Promise<unknown>): void }

const excludedHeaders = [
  'cookie', 'authorization', 'proxy-authorization', 'range', 'upgrade',
  'rsc', 'next-action', 'next-url', 'next-router-state-tree', 'next-router-prefetch',
  'next-router-segment-prefetch', 'x-prerender-revalidate', 'x-middleware-prefetch',
  'cf-access-jwt-assertion', 'x-api-key',
]

function publicPage(request: Request, site: string | undefined): Page | null {
  if (request.method !== 'GET' || !site || excludedHeaders.some(h => request.headers.has(h))) return null
  const { origin, pathname, search } = new URL(request.url)
  if (origin !== site.replace(/\/$/, '') || search) return null
  switch (pathname) {
    case '/': return 'home'
    case '/feed.xml': return 'feed'
    case '/sitemap.xml': return 'sitemap'
    case '/robots.txt': return 'robots'
    case '/admin': case '/editor': case '/api': case '/search': case '/category': return null
  }
  if (/^\/category\/[\w-]+$/.test(pathname)) return 'category'
  if (/^\/[a-zA-Z0-9][\w-]*$/.test(pathname)) return 'article'
  return null
}

// The cache key must track every mutation, even when a writer skips its
// post-commit hooks. Migration 013 rotates this value in the write transaction.
// Only current, discoverable articles qualify. Historical addresses, drafts,
// missing rows and pre-backfill slugs continue through Next's normal resolver.
const generationSql = 'SELECT generation FROM public_cache_generation WHERE id = 1'
const articleSql = `${generationSql} AND EXISTS (
  SELECT 1 FROM article_slug_addresses reg
  JOIN formal_publications f ON f.article_id = reg.article_id
  JOIN article_versions v ON v.article_id = f.article_id AND v.version = f.version
  ${CANONICAL_LATEST_JOIN}
  WHERE reg.slug = ? AND reg.kind = 'current' AND ${discoveryConditions().join(' AND ')}
)`

async function generation(db: D1Database, slug?: string) {
  const stmt = slug ? db.prepare(articleSql).bind(slug) : db.prepare(generationSql)
  return (await stmt.first<{ generation: string }>())?.generation
}

function deliver(response: Response, status: 'HIT' | 'MISS') {
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'private, no-store')
  headers.set('X-Blog-Cache', status)
  headers.delete('age')
  return new Response(response.body, { status: response.status, headers })
}

// Pages survive a failed read by rendering defaults (no navigation, theme or
// related posts). Report every failure so such a page is served but not kept.
function watchReads(db: D1Database, onFailure: () => void): D1Database {
  const originals = new WeakMap<object, D1PreparedStatement>()
  const observe = <T>(result: T): T => {
    if (result instanceof Promise) result.catch(onFailure)
    return result
  }
  const watchStatement = (statement: D1PreparedStatement): D1PreparedStatement => {
    const watched = new Proxy(statement, {
      get(target, property) {
        const value = Reflect.get(target, property, target)
        if (typeof value !== 'function') return value
        return (...args: unknown[]) => {
          const result = value.apply(target, args)
          return property === 'bind' ? watchStatement(result) : observe(result)
        }
      },
    })
    originals.set(watched, statement)
    return watched
  }
  return new Proxy(db, {
    get(target, property) {
      if (property === 'prepare') return (sql: string) => watchStatement(target.prepare(sql))
      if (property === 'batch') {
        return (statements: D1PreparedStatement[]) =>
          observe(target.batch(statements.map(statement => originals.get(statement) ?? statement)))
      }
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

async function store(
  cache: PageCache, key: Request, response: Response, page: Page,
  db: D1Database, version: string, readFailed: () => boolean,
) {
  // Next can stream a redirect, a 404 or an error AFTER committing HTTP 200.
  // Consume the clone off the response path, with a bound on memory per fill.
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > 4 * 1024 * 1024) {
      await reader.cancel()
      return
    }
    text += decoder.decode(value, { stream: true })
  }
  text += decoder.decode()
  if (readFailed()) return
  if (!text || /NEXT_HTTP_ERROR_FALLBACK|NEXT_REDIRECT|:E\{\\"digest|id="__next_error__"/.test(text)) return
  if (page === 'feed' && (!text.includes('<item>') || !text.includes('</rss>'))) return
  if (page === 'sitemap' && (text.indexOf('<url>') === text.lastIndexOf('<url>') || !text.includes('</urlset>'))) return
  if (page === 'robots' && !text.includes('Sitemap:')) return
  if (['home', 'category', 'article'].includes(page) &&
      (!text.includes(`data-public-page="${page}"`) || !text.includes('</html>'))) return

  // An edit during streaming must never populate a cache with mixed versions.
  if (page !== 'robots' && await generation(db) !== version) return
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  headers.set('Cache-Control', 'public, max-age=86400')
  await cache.put(key, new Response(text, { headers }))
}

export async function servePublicPage(
  request: Request, env: CloudflareEnv, ctx: Context, build: string | undefined,
  render: (request: Request, env: CloudflareEnv) => Promise<Response> | Response,
  openCache: () => Promise<PageCache> = () => caches.open('blogman-public'),
): Promise<Response> {
  const page = publicPage(request, env.NEXT_PUBLIC_SITE_URL)
  const db = env.DB
  if (!page || !db || !build) return render(request, env)

  const url = new URL(request.url)
  const userAgent = request.headers.get('user-agent') ?? ''
  // Keep Next's blocking bot metadata separate from streaming browser HTML.
  const variant = ['home', 'article', 'category'].includes(page) ? getBotType(userAgent) ?? 'browser' : 'static'
  let version, cache, key
  try {
    version = page === 'robots' ? 'static' : await generation(db, page === 'article' ? url.pathname.slice(1) : undefined)
    if (version) {
      cache = await openCache()
      key = new Request(`${url.origin}/__public/${encodeURIComponent(build)}/${version}/${variant}${url.pathname}`)
      const hit = await cache.match(key)
      if (hit) return deliver(hit, 'HIT')
    }
  } catch {
    return render(request, env)
  }
  if (!version || !cache || !key) return render(request, env)

  // Only the user agent participates in rendering. Never forward cookies,
  // arbitrary host overrides, middleware rewrites or flight headers.
  const anonymous = new Request(request.url, {
    headers: { accept: '*/*', 'user-agent': userAgent },
    signal: request.signal,
  })
  let failed = false
  const response = await render(anonymous, { ...env, DB: watchReads(db, () => { failed = true }) })
  const type = response.headers.get('content-type')?.split(';')[0]
  const expected = page === 'robots' ? 'text/plain'
    : page === 'feed' || page === 'sitemap' ? 'application/xml' : 'text/html'
  if (response.status !== 200 || !response.body || type !== expected ||
      ['set-cookie', 'content-encoding', 'content-range', 'location'].some(h => response.headers.has(h))) {
    return response
  }
  ctx.waitUntil(store(cache, key, response.clone(), page, db, version, () => failed).catch(() => undefined))
  return deliver(response, 'MISS')
}
