import { getPosts, searchPosts, getCategories } from '@/lib/db'
import { listIdentityFacts } from '@/lib/repositories/articles'
import type { PostWithTags } from '@/lib/db'
import { getAppCloudflareEnv } from '@/lib/cloudflare'
import { rethrowIfDatabaseMigrationRequired } from '@/lib/database-errors'
import { PenLine } from 'lucide-react'
import Link from 'next/link'
import { PostListClient } from './PostListClient'
import { FilterBar } from './FilterBar'
import { AdminPageHeader, adminPrimaryActionClass } from '@/components/AdminPageHeader'

export const metadata = { title: '文章管理' }

/** The list read model — a post augmented with its article identity + current version (B2-06). */
export interface AdminListPost extends PostWithTags {
  articleId: number | null
  version: number | null
  /** Canonical B3 fact — true when a formal_publication exists (any lifecycle). */
  formalPublished: boolean | null
  /** Canonical lifecycle ('published' | 'unpublished'), null when never formally published. */
  lifecycle: 'published' | 'unpublished' | null
}

export default async function AdminPostsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; category?: string }>
}) {
  const params = await searchParams
  const { q, status, category } = params

  const env = await getAppCloudflareEnv()
  // 分类列表与文章列表互不依赖：提前发起，和文章查询并行。
  const categoriesPromise = env?.DB
    ? getCategories(env.DB).then(
        (cats) => ({ ok: true as const, cats }),
        (error: unknown) => ({ ok: false as const, error }),
      )
    : null
  let sourcePosts: Awaited<ReturnType<typeof getPosts>> = []

  if (env?.DB) {
    try {
      if (q && q.trim()) {
        sourcePosts = await searchPosts(env.DB, q.trim(), 200, true, true, true, true) // includeDrafts, includeEncrypted, includeHidden, includeDeleted
      } else {
        sourcePosts = await getPosts(env.DB, 200, 0, true, true, true, true) // includeDrafts, includeEncrypted, includeHidden, includeDeleted
      }
    } catch (error) {
      rethrowIfDatabaseMigrationRequired(error)
      console.error('Posts fetch error:', error)
    }
  }

  // B2-06 — merge the versioned-authority facts (article id + current version) so
  // every list write action can carry expected version + operation id. Falls back
  // to null facts (legacy direct writes) on a ledger-only DB that lacks identity tables.
  let versionFacts: Map<number, import('@/lib/repositories/articles').PostVersionFact> = new Map()
  if (env?.DB) {
    const facts = await listIdentityFacts(env.DB, sourcePosts.map((p) => p.id))
    versionFacts = facts
  }
  const posts: AdminListPost[] = sourcePosts.map((p) => {
    const fact = versionFacts.get(p.id)
    return {
      ...p,
      articleId: fact?.articleId ?? null,
      version: fact?.version ?? null,
      formalPublished: fact ? fact.formalPublished : null,
      lifecycle: fact?.lifecycle ?? null,
    }
  })

  // 从 categories 表获取正式分类列表（用于 PostRow 下拉菜单）
  let dbCategories: string[] = []
  if (categoriesPromise) {
    const result = await categoriesPromise
    if (result.ok) dbCategories = result.cats.map(c => c.name).filter(n => n !== '未分类')
    else rethrowIfDatabaseMigrationRequired(result.error)
  }

  // 从文章数据提取分类（用于 FilterBar 筛选）
  const postCategories = Array.from(
    new Set(sourcePosts.map((p) => p.category).filter(Boolean))
  ) as string[]

  const stats = {
    // 全部 = 未删除的文章；已删除文章只在「已删除」tab 可见
    all: sourcePosts.filter((p) => p.status !== 'deleted').length,
    published: sourcePosts.filter((p) => p.status === 'published').length,
    draft: sourcePosts.filter((p) => p.status === 'draft').length,
    deleted: sourcePosts.filter((p) => p.status === 'deleted').length,
    encrypted: sourcePosts.filter((p) => !!p.password).length,
    unlisted: sourcePosts.filter((p) => p.is_hidden === 1).length,
    pinned: sourcePosts.filter((p) => p.is_pinned === 1).length,
  }

  let filteredPosts = posts
  if (!status || status === 'all') {
    // 默认视图不展示已删除文章（回收站语义：仅在「已删除」tab 可见）
    filteredPosts = filteredPosts.filter((p) => p.status !== 'deleted')
  } else {
    switch (status) {
      case 'encrypted':
        filteredPosts = filteredPosts.filter((p) => !!p.password)
        break
      case 'unlisted':
        filteredPosts = filteredPosts.filter((p) => p.is_hidden === 1)
        break
      case 'pinned':
        filteredPosts = filteredPosts.filter((p) => p.is_pinned === 1)
        break
      default:
        filteredPosts = filteredPosts.filter((p) => p.status === status)
    }
  }
  if (category && category !== 'all') {
    filteredPosts = filteredPosts.filter((p) => p.category === category)
  }

  return (
    <div>
      <AdminPageHeader
        title="文章"
        description={`共 ${stats.all} 篇，${stats.published} 篇已发布。`}
        actions={
          <Link href="/editor" className={adminPrimaryActionClass}>
            <PenLine className="w-4 h-4" aria-hidden="true" />
            写文章
          </Link>
        }
      />
      <FilterBar
        currentStatus={status}
        currentCategory={category}
        categories={postCategories}
        initialQuery={q}
        counts={stats}
        resultCount={filteredPosts.length}
      />

      {filteredPosts.length === 0 ? (
        <div className="border-b border-[var(--editor-line)] py-16 text-center">
          <p
            className="text-lg font-semibold text-[var(--editor-ink)]"
            style={{ fontFamily: 'var(--workbench-serif)' }}
          >
            {q ? '没有找到匹配的文章' : '还没有任何文章'}
          </p>
          <p className="mt-1 text-sm text-[var(--stone-gray)]">
            {q ? '换个关键词试试。' : '写下第一篇，它会出现在这里。'}
          </p>
          {!q && (
            <Link href="/editor" className={`${adminPrimaryActionClass} mt-5 !inline-flex`}>
              <PenLine className="h-4 w-4" aria-hidden="true" />
              写第一篇文章
            </Link>
          )}
        </div>
      ) : (
        <PostListClient posts={filteredPosts} categories={dbCategories} />
      )}
    </div>
  )
}
