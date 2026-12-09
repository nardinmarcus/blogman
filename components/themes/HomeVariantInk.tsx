'use client'

import Link from 'next/link'
import { formatDateCompact } from '@/lib/public-date'
import { SiteHeader } from '@/components/SiteHeader'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteNavLink } from '@/components/SiteNavLink'
import { Pagination } from '@/components/Pagination'
import type { HomeProps } from '@/components/HomeClient'
import type { PostWithTags } from '@/lib/db'

function splitInkDate(ts: number): { day: string; ym: string; full: string } {
  const [year = '', month = '', day = ''] = formatDateCompact(ts).split('-')
  return {
    day,
    ym: `${year}.${month}`,
    full: `${year}.${month}.${day}`,
  }
}

function getFeaturedGlyph(post: PostWithTags): string {
  const source = (post.category || post.title).trim()
  return Array.from(source).slice(0, 2).join('')
}

function RssIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M4 11a9 9 0 0 1 9 9" />
      <path d="M4 4a16 16 0 0 1 16 16" />
      <circle cx="5" cy="19" r="1" />
    </svg>
  )
}

function PinIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-label="加密文章"
      style={{ display: 'inline', marginLeft: 8, verticalAlign: 'middle', color: 'var(--stone-gray)' }}
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

export function HomeVariantInk({
  initialTheme,
  posts,
  categories,
  navLinks,
  currentPage,
  totalPages,
}: HomeProps) {
  const pinnedPost = currentPage === 1 ? posts.find((post) => post.is_pinned === 1) : undefined
  const featuredPost = currentPage === 1 ? (pinnedPost ?? posts[0] ?? null) : null
  const listPosts = featuredPost
    ? posts.filter((post) => post.slug !== featuredPost.slug)
    : posts

  const aboutLink = navLinks.find(
    (link) => /关于|about/i.test(link.label) || /^\/?about(\/|$)/i.test(link.url)
  )

  const featuredDate = featuredPost ? splitInkDate(featuredPost.published_at) : null
  const featuredLabel = featuredPost
    ? featuredPost.tags.length > 0
      ? featuredPost.tags.slice(0, 3).join(' · ')
      : featuredPost.category || ''
    : ''

  return (
    <div
      className="theme-home-ink min-h-full flex flex-col"
      style={{ background: 'var(--background)', color: 'var(--editor-ink)' }}
    >
      <SiteHeader
        initialTheme={initialTheme}
        navLinks={navLinks}
        categories={categories}
      />

      <main className="ink-home-main flex-1 mx-auto w-full">
        {/* Hero */}
        <section className="ink-hero">
          <h1 className="ink-hero-title">Namoo</h1>
          <div className="ink-hero-meta">
            <p className="ink-hero-desc">记录思考，分享所学。</p>
            <div className="ink-hero-actions">
              <a href="/feed.xml" className="ink-btn-primary">
                <RssIcon size={16} />
                <span>RSS 订阅</span>
              </a>
              {aboutLink && (
                <SiteNavLink link={aboutLink} className="ink-btn-secondary">
                  {aboutLink.label}
                </SiteNavLink>
              )}
            </div>
          </div>
        </section>

        {/* Category pills */}
        {categories.length > 0 && (
          <nav aria-label="文章分类" className="ink-cat-pills">
            <Link href="/" aria-current="page" className="ink-cat-pill ink-cat-pill-active">
              全部
            </Link>
            {categories.map((cat) => (
              <Link key={cat.slug} href={`/category/${cat.slug}`} className="ink-cat-pill">
                {cat.name}
              </Link>
            ))}
          </nav>
        )}

        {/* Featured post */}
        {featuredPost && featuredDate && (
          <article className="ink-featured">
            <Link
              href={`/${featuredPost.slug}`}
              aria-label={`阅读：${featuredPost.title}`}
              className="ink-featured-art"
            >
              {featuredLabel && (
                <span aria-hidden="true" className="ink-featured-art-kicker">
                  {featuredLabel}
                </span>
              )}
              <span aria-hidden="true" className="ink-featured-art-ring" />
              <span aria-hidden="true" className="ink-featured-art-glyph">
                {getFeaturedGlyph(featuredPost)}
              </span>
            </Link>

            <div className="ink-featured-body">
              {(featuredPost.is_pinned === 1 || featuredPost.category) && (
                <div className="ink-featured-kicker">
                  {featuredPost.is_pinned === 1 && <PinIcon />}
                  <span>
                    {[
                      featuredPost.is_pinned === 1 ? '置顶' : null,
                      featuredPost.category,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
              )}

              <h2 className="ink-featured-title">
                <Link href={`/${featuredPost.slug}`} className="ink-title-link">
                  {featuredPost.title}
                  {featuredPost.password && <LockIcon />}
                </Link>
              </h2>

              {featuredPost.description && (
                <p className="ink-featured-desc">{featuredPost.description}</p>
              )}

              <div className="ink-featured-meta">
                <time dateTime={formatDateCompact(featuredPost.published_at)}>
                  {featuredDate.full}
                </time>
                {featuredPost.tags.slice(0, 3).map((tag) => (
                  <span key={tag}>#{tag}</span>
                ))}
              </div>
            </div>
          </article>
        )}

        {/* Two-column body: Latest posts + Aside */}
        <div className="ink-body-grid">
          <section aria-labelledby="ink-latest-heading" className="ink-latest-section">
            <div className="ink-latest-head">
              <h2 id="ink-latest-heading" className="ink-latest-heading">
                最新文章
              </h2>
              {posts.length > 0 && (
                <span className="ink-latest-page">
                  第 {currentPage} / {totalPages} 页
                </span>
              )}
            </div>

            {posts.length === 0 ? (
              <div className="ink-empty-state">还没有文章</div>
            ) : listPosts.length > 0 ? (
              <div>
                {listPosts.map((post) => {
                  const { day, ym } = splitInkDate(post.published_at)
                  return (
                    <article key={post.slug}>
                      <Link href={`/${post.slug}`} className="ink-post-row">
                        <time
                          dateTime={formatDateCompact(post.published_at)}
                          className="ink-post-date"
                        >
                          <span className="ink-post-day">{day}</span>
                          <span className="ink-post-ym">{ym}</span>
                        </time>

                        <div className="ink-post-content">
                          <h3 className="ink-post-title">
                            {post.title}
                            {post.password && <LockIcon />}
                          </h3>
                          {post.description && (
                            <p className="ink-post-summary">{post.description}</p>
                          )}
                          {(post.category || post.is_pinned === 1 || post.tags.length > 0) && (
                            <div className="ink-post-meta">
                              {post.category && (
                                <span className="ink-post-cat">{post.category}</span>
                              )}
                              {post.is_pinned === 1 && (
                                <span className="ink-post-pin">置顶</span>
                              )}
                              {post.tags.slice(0, 2).map((tag) => (
                                <span key={tag}>#{tag}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      </Link>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="ink-empty-state">暂无更多文章</div>
            )}

            <div className="ink-pagination-wrap">
              <Pagination currentPage={currentPage} totalPages={totalPages} basePath="/" />
            </div>
          </section>

          <aside className="ink-aside" aria-label="侧边栏">
            {categories.length > 0 && (
              <section>
                <h2 className="ink-aside-heading">分类</h2>
                <div className="ink-aside-cats">
                  {categories.map((cat) => (
                    <Link
                      key={cat.slug}
                      href={`/category/${cat.slug}`}
                      className="ink-aside-cat-link"
                    >
                      <span>{cat.name}</span>
                      {typeof cat.postCount === 'number' && (
                        <span className="ink-aside-cat-count">{cat.postCount}</span>
                      )}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section className="ink-rss-box">
              <div className="ink-rss-head">
                <span className="ink-rss-badge" aria-hidden="true">
                  <RssIcon size={16} />
                </span>
                <h2 className="ink-rss-title">RSS 订阅</h2>
              </div>
              <p className="ink-rss-desc">通过 RSS 阅读器订阅最新文章更新。</p>
              <a href="/feed.xml" className="ink-rss-link">
                通过 RSS 订阅 →
              </a>
            </section>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
