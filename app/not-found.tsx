import Link from 'next/link'
import { getAppCloudflareEnv } from '@/lib/cloudflare'
import { getSiteHeaderData, type SiteCategoryLink, type SiteNavLink } from '@/lib/site'
import { listPublicArticles } from '@/lib/public-read'
import { formatDate } from '@/lib/public-date'
import { DEFAULT_THEME, type Theme } from '@/lib/appearance'
import { SiteHeader } from '@/components/SiteHeader'
import { SiteFooter } from '@/components/SiteFooter'

export const metadata = { title: '页面不存在' }

const RECENT_LIMIT = 5

export default async function NotFound() {
  let navLinks: SiteNavLink[] = []
  let categories: SiteCategoryLink[] = []
  let defaultTheme: Theme = DEFAULT_THEME
  let recent: Awaited<ReturnType<typeof listPublicArticles>> = []
  try {
    const env = await getAppCloudflareEnv()
    if (env?.DB) {
      const [headerData, posts] = await Promise.all([
        getSiteHeaderData(env.DB),
        listPublicArticles(env.DB, { limit: RECENT_LIMIT }),
      ])
      ;({ navLinks, categories, defaultTheme } = headerData)
      recent = posts
    }
  } catch (error) {
    // The 404 page must render even when the database is unavailable.
    console.error('not-found: site data unavailable', error instanceof Error ? error.message : String(error))
  }

  return (
    <div className="min-h-full flex flex-col bg-[var(--background)]">
      <SiteHeader initialTheme={defaultTheme} navLinks={navLinks} categories={categories} />

      <main className="page-main flex-1 mx-auto max-w-3xl w-full px-4 sm:px-6 py-14 sm:py-20">
        <h1 className="article-display-title text-3xl sm:text-4xl font-bold leading-tight text-[var(--editor-ink)]">
          这一页不在这里
        </h1>
        <p className="mt-4 max-w-prose text-base leading-relaxed text-[var(--editor-muted)]">
          链接可能有误，或者这篇文章已经下线。可以回到首页，或者搜一搜想找的内容。
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center rounded-lg bg-[var(--editor-accent)] px-4 py-2 text-sm font-semibold text-[var(--editor-accent-ink)] transition hover:brightness-105"
          >
            返回首页
          </Link>
          <Link
            href="/search"
            className="inline-flex items-center rounded-lg border border-[var(--editor-line)] px-4 py-2 text-sm font-medium text-[var(--editor-ink)] transition hover:bg-[var(--editor-panel)]"
          >
            搜索文章
          </Link>
        </div>

        {recent.length > 0 && (
          <section className="mt-16 border-t border-[var(--editor-line)] pt-8" aria-labelledby="not-found-recent">
            <h2 id="not-found-recent" className="text-sm font-semibold text-[var(--editor-muted)]">
              最近的文章
            </h2>
            <ul className="mt-4 divide-y divide-[var(--editor-line)]">
              {recent.map((post) => (
                <li key={post.slug}>
                  <Link
                    href={`/${post.slug}`}
                    className="group flex items-baseline justify-between gap-4 py-3"
                  >
                    <span className="text-base text-[var(--editor-ink)] transition-colors group-hover:text-[var(--editor-accent)]">
                      {post.title}
                    </span>
                    <time className="shrink-0 text-xs tabular-nums text-[var(--stone-gray)]">
                      {formatDate(post.published_at)}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  )
}
