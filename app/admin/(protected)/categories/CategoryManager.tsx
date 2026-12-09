'use client'

import { useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { useToast } from '@/components/Toast'
import { Modal } from '@/components/Modal'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { AdminSectionHeader } from '@/components/AdminPageHeader'

interface Category {
  name: string
  slug: string
  post_count: number
}

export function CategoryManager({ initialCategories }: { initialCategories: Category[] }) {
  const fieldId = useId()
  const [categories, setCategories] = useState(initialCategories)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [editingSlug, setEditingSlug] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editSlugVal, setEditSlugVal] = useState('')
  const [deleteModal, setDeleteModal] = useState<{ slug: string; name: string } | null>(null)
  const router = useRouter()
  const toast = useToast()

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !slug.trim()) return

    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), slug: slug.trim() }),
      })
      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        throw new Error(data.error || '创建失败')
      }
      setName('')
      setSlug('')
      router.refresh()
      // Optimistic update
      setCategories((prev) => [...prev, { name: name.trim(), slug: slug.trim(), post_count: 0 }])
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建失败')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (catSlug: string, catName: string) => {
    setDeleteModal({ slug: catSlug, name: catName })
  }

  const confirmDelete = async () => {
    if (!deleteModal) return false

    try {
      const res = await fetch('/api/admin/categories', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: deleteModal.slug }),
      })
      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        throw new Error(data.error || '删除失败')
      }
      setCategories((prev) => prev.filter((c) => c.slug !== deleteModal.slug))
      toast.success('分类已删除')
      setDeleteModal(null)
      router.refresh()
      return true
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败')
      return false
    }
  }

  const startEditing = (cat: Category) => {
    setEditingSlug(cat.slug)
    setEditName(cat.name)
    setEditSlugVal(cat.slug)
  }

  const handleUpdate = async () => {
    if (!editingSlug || !editName.trim() || !editSlugVal.trim()) return
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldSlug: editingSlug, name: editName.trim(), slug: editSlugVal.trim() }),
      })
      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        throw new Error(data.error || '更新失败')
      }
      setCategories((prev) =>
        prev.map((c) => c.slug === editingSlug ? { ...c, name: editName.trim(), slug: editSlugVal.trim() } : c)
      )
      setEditingSlug(null)
      toast.success('分类已更新')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '更新失败')
    }
  }

  const moveCategory = async (index: number, direction: 'up' | 'down') => {
    const swapIndex = direction === 'up' ? index - 1 : index + 1
    if (swapIndex < 0 || swapIndex >= categories.length) return

    const next = [...categories]
    next[index] = categories[swapIndex]
    next[swapIndex] = categories[index]

    try {
      const res = await fetch('/api/admin/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slugs: next.map((c) => c.slug) }),
      })
      if (!res.ok) throw new Error()
      setCategories(next)
      router.refresh()
    } catch {
      toast.error('排序失败')
    }
  }

  // Auto-generate slug from name
  const handleNameChange = (val: string) => {
    setName(val)
    const autoSlug = val
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9\u4e00-\u9fff-]/g, '')
    if (!slug || slug === name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9\u4e00-\u9fff-]/g, '')) {
      setSlug(autoSlug)
    }
  }

  const rowGrid = 'grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_56px_auto] gap-x-4 gap-y-1 items-center'
  const iconBtn = 'grid h-8 w-8 place-items-center rounded text-[var(--stone-gray)] hover:bg-[var(--editor-soft)] hover:text-[var(--editor-ink)] disabled:opacity-30 disabled:hover:bg-transparent'

  return (
    <div className="grid grid-cols-1 gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_280px]">
      {/* 分类列表 */}
      <section aria-labelledby="category-list" className="min-w-0">
        <h2 id="category-list" className="sr-only">分类列表</h2>
        <div className={`${rowGrid} border-b border-[var(--editor-line)] pb-2.5 font-mono text-[11px] tracking-[0.1em] text-[var(--stone-gray)]`}>
          <span>名称</span>
          <span className="hidden sm:block">SLUG</span>
          <span className="hidden sm:block text-right">文章</span>
          <span className="text-right">操作</span>
        </div>
        <ul className="divide-y divide-[var(--editor-line)] border-b border-[var(--editor-line)]">
          {categories.map((cat, index) => (
            <li key={cat.slug} className={`${rowGrid} py-3.5`}>
              {editingSlug === cat.slug ? (
                <>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    aria-label="分类名称"
                    className="h-9 min-w-0 rounded border border-[var(--editor-line)] bg-[var(--background)] px-2.5 text-[var(--editor-ink)] outline-none focus:border-[var(--editor-ink)] text-sm"
                  />
                  <input
                    type="text"
                    value={editSlugVal}
                    onChange={(e) => setEditSlugVal(e.target.value)}
                    aria-label="分类 slug"
                    className="h-9 min-w-0 rounded border border-[var(--editor-line)] bg-[var(--background)] px-2.5 text-[var(--editor-ink)] outline-none focus:border-[var(--editor-ink)] font-mono text-xs max-sm:col-start-1 max-sm:row-start-2"
                  />
                  <span className="hidden sm:block text-right font-mono text-xs tabular-nums text-[var(--stone-gray)]">{cat.post_count}</span>
                  <div className="flex justify-end gap-3 text-[13px] max-sm:col-start-2 max-sm:row-start-1">
                    <button type="button" onClick={handleUpdate} className="font-medium text-[var(--editor-accent)] hover:underline">保存</button>
                    <button type="button" onClick={() => setEditingSlug(null)} className="text-[var(--stone-gray)] hover:underline">取消</button>
                  </div>
                </>
              ) : (
                <>
                  <span
                    className="truncate text-base font-semibold text-[var(--editor-ink)]"
                    style={{ fontFamily: 'var(--workbench-serif)' }}
                  >
                    {cat.name}
                  </span>
                  <span className="truncate font-mono text-xs text-[var(--stone-gray)] max-sm:col-start-1 max-sm:row-start-2">
                    /{cat.slug}
                    <span className="sm:hidden"> · {cat.post_count} 篇</span>
                  </span>
                  <span className="hidden sm:block text-right font-mono text-xs tabular-nums text-[var(--editor-muted)]">{cat.post_count}</span>
                  <div className="flex items-center justify-end gap-1 max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveCategory(index, 'up')}
                      aria-label={`上移 ${cat.name}`}
                      title="上移"
                      className={iconBtn}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={index === categories.length - 1}
                      onClick={() => moveCategory(index, 'down')}
                      aria-label={`下移 ${cat.name}`}
                      title="下移"
                      className={iconBtn}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => startEditing(cat)} className="ml-2 text-[13px] text-[var(--editor-ink)] hover:text-[var(--editor-accent)]">编辑</button>
                    <button type="button" onClick={() => handleDelete(cat.slug, cat.name)} className="ml-2 text-[13px] text-[var(--stone-gray)] hover:text-danger">删除</button>
                  </div>
                </>
              )}
            </li>
          ))}
          {categories.length === 0 && (
            <li className="py-8 text-sm text-[var(--editor-muted)]">还没有分类。在右侧添加第一个。</li>
          )}
        </ul>
      </section>

      {/* 添加分类 */}
      <section aria-labelledby="category-add" className="lg:sticky lg:top-8 lg:self-start">
        <AdminSectionHeader id="category-add" title="添加分类" />
        <form onSubmit={handleAdd} className="space-y-4 pt-5">
          <div>
            <label htmlFor={`${fieldId}-0`} className="mb-1.5 block text-[13px] font-medium text-[var(--editor-ink)]">名称</label>
            <input id={`${fieldId}-0`}
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="如：AI工具"
              className="h-10 w-full rounded border border-[var(--editor-line)] bg-[var(--background)] px-3 text-sm text-[var(--editor-ink)] outline-none transition focus:border-[var(--editor-ink)]"
            />
          </div>
          <div>
            <label htmlFor={`${fieldId}-2`} className="mb-1.5 block text-[13px] font-medium text-[var(--editor-ink)]">Slug</label>
            <input id={`${fieldId}-2`}
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="如：ai-tools"
              className="h-10 w-full rounded border border-[var(--editor-line)] bg-[var(--background)] px-3 text-sm text-[var(--editor-ink)] outline-none transition focus:border-[var(--editor-ink)] font-mono"
            />
          </div>
          {error && <p className="text-xs text-danger">{error}</p>}
          <button
            type="submit"
            disabled={loading || !name.trim() || !slug.trim()}
            className="inline-flex h-10 w-full items-center justify-center rounded bg-[var(--editor-ink)] px-4 text-sm font-medium text-[var(--background)] transition hover:bg-[var(--editor-accent)] disabled:opacity-40 disabled:hover:bg-[var(--editor-ink)]"
          >
            {loading ? '添加中…' : '添加分类'}
          </button>
        </form>
      </section>

      {/* Delete confirmation modal */}
      <Modal
        isOpen={!!deleteModal}
        onClose={() => setDeleteModal(null)}
        onConfirm={confirmDelete}
        title="确认删除"
        description={`确定删除分类「${deleteModal?.name}」吗？`}
        confirmText="删除"
        type="danger"
      />
    </div>
  )
}
