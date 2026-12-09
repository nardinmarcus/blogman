'use client'

/* eslint-disable @next/next/no-img-element */

// 墨与朱砂 — homepage from the design canvas (Main artboard): white paper, ink
// serif headings, one cinnabar accent. Same visual system as the admin workbench.

import Link from 'next/link'
import { Lock, Pin, Rss } from 'lucide-react'
import { SiteHeader } from '@/components/SiteHeader'
import { SiteFooter } from '@/components/SiteFooter'
import { Pagination } from '@/components/Pagination'
import type { HomeProps } from '@/components/HomeClient'
import type { PostWithTags } from '@/lib/db'
import { formatDateShort, formatYear } from '@/lib/public-date'

const SERIF = { fontFamily: 'var(--logo-font)' } as const
const MONO = { fontFamily: '"JetBrains Mono", ui-monospace, monospace' } as const

function dayParts(ts: number) {
  const [month, day] = formatDateShort(ts).split('.')
  return { day, ym: `${formatYear(ts)}.${month}` }
}

function fullDate(ts: number) {
  const { day, ym } = dayParts(ts)
  return `${ym}.${day}`
}

/** Large glyph for a cover-less feature block: the category, else the title's first two characters. */
function glyphFor(post: PostWithTags) {
  const source = (post.category && post.category !== '未分类' ? post.category : post.title).trim()
  return Array.from(source).slice(0, 2).join('')
}

function categoryHref(name: string | null, slugMap: Record<string, string>) {
  if (!name) return null
  const slug = slugMap[name]
  return slug ? `/category/${slug}` : null
}

function Feature({ post, slugMap }: { post: PostWithTags; slugMap: Record<string, string> }) {
  const catHref = categoryHref(post.category, slugMap)
  return (
    <article className="my-12 md:mb-[72px] flex flex-wrap items-center gap-8 md:gap-12">
      <Link
        href={`/${post.slug}`}
        aria-label={`阅读：${post.title}`}
        className="relative block flex-[1_1_520px] aspect-[16/10] overflow-hidden rounded bg-[var(--editor-accent)] text-[var(--editor-accent-ink)]"
      >
        {post.cover_image && !post.password ? (
          <img src={post.cover_image} alt="" className="absolute inset-0 h-full w-full object-cover" loading="eager" />
        ) : (
          <>
            <span
              className="absolute left-6 md:left-10 bottom-1 md:bottom-2 font-bold leading-none opacity-95 text-[96px] sm:text-[150px] lg:text-[200px] whitespace-nowrap"
              style={SERIF}
              aria-hidden="true"
            >
              {glyphFor(post)}
            </span>
            {post.tags.length > 0 && (
              <span
                className="absolute left-7 md:left-11 top-6 md:top-9 text-[13px] tracking-[0.16em] text-white/85 uppercase"
                style={MONO}
                aria-hidden="true"
              >
                {post.tags.slice(0, 3).join(' · ')}
              </span>
            )}
            <span aria-hidden="true" className="absolute right-6 md:right-10 top-6 md:top-9 size-12 md:size-[72px] rounded-full border-[1.5px] border-white/70" />
          </>
        )}
      </Link>
      <div className="flex-[1_1_380px] flex flex-col gap-4 md:gap-[18px] min-w-0">
        <div className="flex items-center gap-2.5 text-[13px] font-semibold tracking-[0.04em] text-[var(--editor-accent)]">
          {post.is_pinned === 1 && <Pin className="size-[15px]" strokeWidth={1.75} aria-hidden="true" />}
          {post.is_pinned === 1 ? '置顶' : '最新'}
          {post.category && (
            <>
              <span aria-hidden="true">·</span>
              {catHref ? <Link href={catHref} className="hover:underline">{post.category}</Link> : post.category}
            </>
          )}
        </div>
        <h2 className="m-0 text-[28px] md:text-[38px] leading-[1.3] font-bold text-[var(--editor-ink)]" style={SERIF}>
          <Link href={`/${post.slug}`} className="text-[var(--editor-ink)] hover:text-[var(--editor-accent)] transition-colors">
            {post.title}
            {post.password && <Lock className="inline ml-2 size-5 align-middle text-[var(--stone-gray)]" aria-label="加密文章" />}
          </Link>
        </h2>
        {post.description && (
          <p className="m-0 text-[16px] md:text-[17px] leading-[1.7] text-[var(--editor-muted)] line-clamp-4">{post.description}</p>
        )}
        <div className="flex flex-wrap gap-4 text-[13px] text-[var(--stone-gray)]" style={MONO}>
          <span>{fullDate(post.published_at)}</span>
          {post.tags.slice(0, 3).map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
        </div>
      </div>
    </article>
  )
}

function Row({ post }: { post: PostWithTags }) {
  const { day, ym } = dayParts(post.published_at)
  const showCover = Boolean(post.cover_image && !post.password)
  return (
    <Link
      href={`/${post.slug}`}
      className="group flex gap-5 md:gap-7 py-6 md:py-7 border-b border-[var(--editor-line)] text-[var(--editor-ink)] hover:text-[var(--editor-ink)]"
    >
      <div className="flex-[0_0_52px] md:flex-[0_0_64px] flex flex-col leading-[1.3] pt-1.5" style={MONO}>
        <span className="text-[20px] font-medium text-[var(--editor-ink)]">{day}</span>
        <span className="text-[12px] text-[var(--stone-gray)]">{ym}</span>
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <h3
          className="m-0 text-[19px] md:text-[22px] leading-[1.45] font-semibold transition-colors group-hover:text-[var(--editor-accent)]"
          style={SERIF}
        >
          {post.title}
          {post.password && <Lock className="inline ml-2 size-4 align-middle text-[var(--stone-gray)]" aria-label="加密文章" />}
          {post.is_pinned === 1 && <Pin className="inline ml-2 size-4 align-middle text-[var(--editor-accent)]" aria-label="置顶" />}
        </h3>
        {post.description && (
          <p className="m-0 text-[15px] leading-[1.7] text-[var(--editor-muted)] line-clamp-2">{post.description}</p>
        )}
        <div className="flex flex-wrap gap-3.5 text-[13px] text-[var(--stone-gray)]">
          {post.category && <span className="text-[var(--editor-accent)]">{post.category}</span>}
          {post.tags.slice(0, 2).map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
        </div>
      </div>
      {showCover && (
        <div aria-hidden="true" className="hidden sm:block flex-[0_0_128px] h-24 overflow-hidden rounded bg-[var(--editor-soft)]">
          <img src={post.cover_image!} alt="" className="h-full w-full object-cover" loading="lazy" />
        </div>
      )}
    </Link>
  )
}

export function HomeInk({
  initialTheme,
  posts,
  categories,
  navLinks,
  currentPage,
  totalPages,
  categorySlugMap,
}: HomeProps) {
  const isFirstPage = currentPage === 1
  // First page leads with a feature: the pinned post if any, else the newest.
  const feature = isFirstPage ? (posts.find((p) => p.is_pinned === 1) ?? posts[0]) : undefined
  const listPosts = feature ? posts.filter((p) => p !== feature) : posts
  const visibleCategories = categories.filter((c) => c.name !== '未分类')

  const tagCounts = new Map<string, number>()
  for (const post of posts) for (const tag of post.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
  const topTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([tag]) => tag)

  const pillBase = 'inline-flex items-center h-9 px-4 rounded-full text-[14px] transition-colors'

  return (
    <div className="theme-home-ink min-h-full flex flex-col bg-[var(--background)] text-[var(--editor-ink)]">
      <SiteHeader initialTheme={initialTheme} navLinks={navLinks} categories={categories} />

      <main className="flex-1 mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        {isFirstPage && (
          <section className="pt-14 pb-10 md:pt-24 md:pb-14 flex flex-wrap items-end justify-between gap-8 md:gap-10 border-b border-[var(--editor-ink)]">
            <h1
              className="m-0 flex-[1_1_520px] text-[44px] sm:text-[clamp(48px,7vw,88px)] leading-[1.12] font-bold tracking-[-0.01em]"
              style={SERIF}
            >
              记录思考，
              <br />
              分享<span className="text-[var(--editor-accent)]">所学</span>。
            </h1>
            <div className="flex-[0_1_340px] flex flex-col gap-5 pb-2.5">
              <p className="m-0 text-[16px] leading-[1.7] text-[var(--editor-muted)]">
                一个人的长期写作。关于工程、AI 与写作本身，慢慢写，认真改。
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="/feed.xml"
                  className="inline-flex items-center gap-2 h-11 px-[18px] rounded-full bg-[var(--editor-ink)] text-white text-[14px] font-medium hover:bg-[var(--editor-accent)] hover:text-white transition-colors"
                >
                  <Rss className="size-4" aria-hidden="true" />
                  RSS 订阅
                </a>
                <Link
                  href="/search"
                  className="inline-flex items-center h-11 px-[18px] rounded-full border border-[#d4d4d4] text-[var(--editor-ink)] text-[14px] font-medium hover:border-[var(--editor-ink)] transition-colors"
                >
                  搜索文章
                </Link>
              </div>
            </div>
          </section>
        )}

        {visibleCategories.length > 0 && (
          <nav aria-label="分类" className="flex flex-wrap gap-2 pt-5">
            <Link href="/" aria-current="page" className={`${pillBase} bg-[var(--editor-ink)] text-white hover:text-white`}>
              全部
            </Link>
            {visibleCategories.map((c) => (
              <Link
                key={c.slug}
                href={`/category/${c.slug}`}
                className={`${pillBase} border border-[var(--editor-line)] text-[var(--editor-muted)] hover:border-[var(--editor-ink)] hover:text-[var(--editor-ink)]`}
              >
                {c.name}
              </Link>
            ))}
          </nav>
        )}

        {posts.length === 0 ? (
          <div className="py-24 text-center">
            <p className="text-lg font-semibold" style={SERIF}>还没有文章</p>
            <p className="mt-1 text-sm text-[var(--stone-gray)]">写下第一篇，它会出现在这里。</p>
          </div>
        ) : (
          <>
            {feature && <Feature post={feature} slugMap={categorySlugMap} />}

            <div className={`flex flex-wrap items-start gap-12 lg:gap-16 pb-20 md:pb-24 ${feature ? '' : 'pt-10'}`}>
              <section aria-labelledby="ink-latest" className="flex-[999_1_560px] min-w-0">
                <div className="flex items-baseline justify-between border-b border-[var(--editor-line)] pb-3.5">
                  <h2 id="ink-latest" className="m-0 text-[24px] font-bold" style={SERIF}>
                    {isFirstPage ? '最新文章' : '文章'}
                  </h2>
                  <span className="text-[13px] text-[var(--stone-gray)]" style={MONO}>
                    第 {currentPage} / {totalPages} 页
                  </span>
                </div>
                {listPosts.map((post) => (
                  <Row key={post.slug} post={post} />
                ))}
                <Pagination currentPage={currentPage} totalPages={totalPages} basePath="/" />
              </section>

              <aside className="flex-[1_1_280px] flex flex-col gap-12">
                {visibleCategories.length > 0 && (
                  <section>
                    <h2 className="m-0 mb-4 text-[12px] tracking-[0.14em] font-medium text-[var(--stone-gray)]" style={MONO}>
                      分类
                    </h2>
                    {visibleCategories.map((c) => (
                      <Link
                        key={c.slug}
                        href={`/category/${c.slug}`}
                        className="flex justify-between py-2.5 border-b border-dashed border-[var(--editor-line)] text-[15px] text-[var(--editor-ink)] hover:text-[var(--editor-accent)]"
                      >
                        <span>{c.name}</span>
                        <span aria-hidden="true" className="text-[var(--stone-gray)]">→</span>
                      </Link>
                    ))}
                  </section>
                )}

                {topTags.length > 0 && (
                  <section>
                    <h2 className="m-0 mb-4 text-[12px] tracking-[0.14em] font-medium text-[var(--stone-gray)]" style={MONO}>
                      标签
                    </h2>
                    <div className="flex flex-wrap gap-2 text-[13px]">
                      {topTags.map((tag) => (
                        <Link
                          key={tag}
                          href={`/search?q=${encodeURIComponent(tag)}`}
                          className="px-2.5 py-1 rounded bg-[var(--editor-soft)] text-[var(--editor-muted)] hover:text-[var(--editor-accent)]"
                        >
                          #{tag}
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                <section className="p-7 border border-[var(--editor-line)] rounded-md flex flex-col gap-3.5">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-12 place-items-center rounded-full bg-[var(--editor-ink)] text-white text-[20px] font-bold"
                      style={SERIF}
                    >
                      木
                    </span>
                    <div className="leading-[1.4]">
                      <div className="font-bold text-[17px]" style={SERIF}>Namoo</div>
                      <div className="text-[13px] text-[var(--stone-gray)]">记录思考，分享所学</div>
                    </div>
                  </div>
                  <p className="m-0 text-[14px] leading-[1.7] text-[var(--editor-muted)]">
                    不追热点，只记录真正想明白的事。
                  </p>
                  <a href="/feed.xml" className="text-[14px] font-medium text-[var(--editor-accent)] hover:underline">
                    通过 RSS 订阅 →
                  </a>
                </section>
              </aside>
            </div>
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  )
}
