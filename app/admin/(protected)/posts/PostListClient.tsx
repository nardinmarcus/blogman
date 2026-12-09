'use client'

import { useState } from 'react'
import { Dropdown } from '@/components/Dropdown'
import { PostRow, POST_ROW_GRID } from './PostRow'
import { useArticleCommand } from '@/lib/article-command-client'
import type { AdminListPost } from './page'
import { Button } from '@/components/ui/Button'

/**
 * B2-06 — the admin posts list client. Owns row selection for batch
 * classification; every article keeps its own version precondition and the
 * Article Command Client reports per-article applied/conflict (a conflicting
 * article is never silently overwritten).
 */
export function PostListClient({
  posts,
  categories,
}: {
  posts: AdminListPost[]
  categories: string[]
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [batchCategory, setBatchCategory] = useState('')
  const { runBatch, loading: applying } = useArticleCommand()

  const toggle = (slug: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(slug)) next.delete(slug)
      else next.add(slug)
      return next
    })
  }

  const allVisibleSelected = posts.length > 0 && posts.every((p) => selected.has(p.slug))

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (allVisibleSelected) {
        for (const p of posts) next.delete(p.slug)
      } else {
        for (const p of posts) next.add(p.slug)
      }
      return next
    })
  }

  const categoryOptions = [
    { value: '', label: '未分类' },
    ...categories.map((cat) => ({ value: cat, label: cat })),
  ]

  const applyBatch = async () => {
    const items = posts
      .filter((p) => selected.has(p.slug))
      .map((p) => ({
        slug: p.slug,
        articleId: p.articleId,
        expectedVersion: p.version,
        category: batchCategory || null,
      }))
    if (items.length === 0) return
    const result = await runBatch(items)
    if (result.ok) setSelected(new Set())
  }

  return (
    <div className="overflow-visible">
      {/* 批量分类操作条 */}
      {selected.size > 0 && (
        <div className="my-2 flex flex-wrap items-center gap-3 rounded bg-[var(--editor-soft)] px-4 py-2.5">
          <span className="text-sm font-medium text-[var(--editor-ink)]">已选 {selected.size} 篇</span>
          <div className="min-w-[160px]">
            <Dropdown
              options={categoryOptions}
              value={batchCategory}
              onChange={setBatchCategory}
              placeholder="选择分类"
              className="w-full"
            />
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={applyBatch}
            disabled={applying}
          >
            {applying ? '应用中...' : '应用分类'}
          </Button>
        </div>
      )}

      {/* 表头 */}
      <div className={`hidden md:grid ${POST_ROW_GRID} items-end gap-4 border-b border-[var(--editor-line)] pb-2.5 pt-4 font-mono text-[11px] tracking-[0.1em] text-[var(--stone-gray)]`}>
        <span className="flex items-center">
          <input
            type="checkbox"
            checked={allVisibleSelected}
            onChange={toggleAll}
            className="h-[15px] w-[15px] accent-[var(--editor-ink)]"
            aria-label="全选"
          />
        </span>
        <span>标题</span>
        <span>状态</span>
        <span>分类</span>
        <span className="text-right">更新 · 阅读</span>
        <span className="sr-only">操作</span>
      </div>

      {/* 文章列表 */}
      <div className="divide-y divide-[var(--editor-line)] border-b border-[var(--editor-line)]">
        {posts.map((post, index) => (
          <PostRow
            key={post.slug}
            post={post}
            categories={categories}
            preferMenuUp={posts.length > 1 && index >= posts.length - 2}
            selected={selected.has(post.slug)}
            onSelectChange={() => toggle(post.slug)}
          />
        ))}
      </div>
    </div>
  )
}
