'use client'

import Link from 'next/link'
import { formatDateCompact } from '@/lib/public-date'
import { SiteHeader } from '@/components/SiteHeader'
import { SiteFooter } from '@/components/SiteFooter'
import { Pagination } from '@/components/Pagination'
import type { HomeProps } from '@/components/HomeClient'
import type { PostWithTags } from '@/lib/db'

function inkDate(ts: number): { iso: string; year: string; monthDay: string; full: string } {
  const iso = formatDateCompact(ts)
  const [year = '', month = '', day = ''] = iso.split('-')
  return { iso, year, monthDay: `${month}.${day}`, full: `${year}.${month}.${day}` }
}

function getSealGlyph(post: PostWithTags): string {
  const source = (post.category || post.title).trim()
  return Array.from(source).slice(0, 2).join('')
}

function groupByYear(posts: PostWithTags[]): { year: string; posts: PostWithTags[] }[] {
  const groups: { year: string; posts: PostWithTags[] }[] = []
  for (const post of posts) {
    const { year } = inkDate(post.published_at)
    const last = groups[groups.length - 1]
    if (last && last.year === year) last.posts.push(post)
    else groups.push({ year, posts: [post] })
  }
  return groups
}

function PinIcon() {
  return (
    <svg
      width="13"
      height="13"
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
  const leadPost = currentPage === 1 ? (pinnedPost ?? posts[0] ?? null) : null
  const listPosts = leadPost ? posts.filter((post) => post.slug !== leadPost.slug) : posts
  const leadDate = leadPost ? inkDate(leadPost.published_at) : null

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
        <header className="ink-intro">
          <h1 className="ink-intro-title">记录思考，分享所学。</h1>
        </header>

        {leadPost && leadDate && (
          <article className="ink-lead">
            <Link href={`/${leadPost.slug}`} className="ink-lead-link">
              <span aria-hidden="true" className="ink-seal">
                {getSealGlyph(leadPost)}
              </span>

              <div className="ink-lead-body">
                <h2 className="ink-lead-title">
                  {leadPost.title}
                  {leadPost.password && <LockIcon />}
                </h2>

                {leadPost.description && (
                  <p className="ink-lead-desc">{leadPost.description}</p>
                )}

                <div className="ink-lead-meta">
                  {leadPost.is_pinned === 1 && (
                    <span className="ink-lead-pin">
                      <PinIcon />
                      置顶
                    </span>
                  )}
                  {leadPost.category && (
                    <span className="ink-post-cat">{leadPost.category}</span>
                  )}
                  <time dateTime={leadDate.iso}>{leadDate.full}</time>
                  {leadPost.tags.slice(0, 3).map((tag) => (
                    <span key={tag}>#{tag}</span>
                  ))}
                </div>
              </div>
            </Link>
          </article>
        )}

        <section aria-labelledby="ink-latest-heading">
          <h2 id="ink-latest-heading" className="sr-only">
            最新文章
          </h2>

          {posts.length === 0 ? (
            <div className="ink-empty-state">还没有文章</div>
          ) : (
            listPosts.length > 0 && (
              <div className="ink-list">
                {groupByYear(listPosts).map((group, index) => (
                  <div key={`${group.year}-${index}`} className="ink-year">
                    <div className="ink-year-label">{group.year}</div>
                    <div className="ink-year-posts">
                      {group.posts.map((post) => {
                        const date = inkDate(post.published_at)
                        return (
                          <article key={post.slug}>
                            <Link href={`/${post.slug}`} className="ink-post-row">
                              <time dateTime={date.iso} className="ink-post-date">
                                {date.monthDay}
                              </time>

                              <div className="ink-post-content">
                                <h3 className="ink-post-title">
                                  {post.title}
                                  {post.password && <LockIcon />}
                                </h3>
                                {post.description && (
                                  <p className="ink-post-summary">{post.description}</p>
                                )}
                              </div>

                              {(post.category || post.is_pinned === 1 || post.tags.length > 0) && (
                                <div className="ink-post-meta">
                                  {(post.is_pinned === 1 || post.tags.length > 0) && (
                                    <div className="ink-post-tags">
                                      {post.is_pinned === 1 && (
                                        <span className="ink-post-pin">置顶</span>
                                      )}
                                      {post.tags.slice(0, 2).map((tag) => (
                                        <span key={tag}>#{tag}</span>
                                      ))}
                                    </div>
                                  )}
                                  {post.category && (
                                    <span className="ink-post-chip">{post.category}</span>
                                  )}
                                </div>
                              )}
                            </Link>
                          </article>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          <div className="ink-pagination-wrap">
            <Pagination currentPage={currentPage} totalPages={totalPages} basePath="/" />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
