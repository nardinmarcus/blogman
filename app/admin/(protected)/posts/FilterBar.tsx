'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Dropdown } from '@/components/Dropdown'

interface FilterBarProps {
  currentStatus?: string
  currentCategory?: string
  categories: string[]
  initialQuery?: string
  counts: {
    all: number
    published: number
    draft: number
    deleted: number
    encrypted: number
    unlisted: number
    pinned: number
  }
  resultCount: number
}

export function FilterBar({
  currentStatus,
  currentCategory,
  categories,
  initialQuery = '',
  counts,
  resultCount,
}: FilterBarProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [query, setQuery] = useState(initialQuery)

  useEffect(() => {
    setQuery(initialQuery)
  }, [initialQuery])

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value === 'all') {
      params.delete(key)
    } else {
      params.set(key, value)
    }
    const qs = params.toString()
    router.push(`/admin/posts${qs ? `?${qs}` : ''}`)
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = query.trim()
    const params = new URLSearchParams(searchParams.toString())
    if (trimmed) {
      params.set('q', trimmed)
    } else {
      params.delete('q')
    }
    const qs = params.toString()
    router.push(`/admin/posts${qs ? `?${qs}` : ''}`)
  }

  const handleClear = () => {
    setQuery('')
    const params = new URLSearchParams(searchParams.toString())
    params.delete('q')
    const qs = params.toString()
    router.push(`/admin/posts${qs ? `?${qs}` : ''}`)
  }

  const activeStatus = currentStatus || 'all'
  const activeCategory = currentCategory || 'all'
  const hasActiveFilters = Boolean(query.trim() || activeStatus !== 'all' || activeCategory !== 'all')

  const categoryOptions = [
    { value: 'all', label: '全部分类' },
    ...categories.map((cat) => ({ value: cat, label: cat })),
  ]

  const statusItems = [
    { value: 'all', label: '全部', count: counts.all },
    { value: 'published', label: '已发布', count: counts.published },
    { value: 'draft', label: '草稿', count: counts.draft },
    { value: 'deleted', label: '已删除', count: counts.deleted },
    { value: 'encrypted', label: '加密', count: counts.encrypted },
    { value: 'unlisted', label: '隐藏', count: counts.unlisted },
    { value: 'pinned', label: '置顶', count: counts.pinned },
  ] as const

  return (
    <div className="mb-2 -mt-2 md:-mt-4">
      <div className="flex flex-col gap-x-6 border-b border-[var(--editor-line)] lg:flex-row lg:items-center lg:justify-between">
        <nav
          aria-label="按状态筛选"
          className="-mb-px flex gap-x-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {statusItems.map((item) => {
            const active = activeStatus === item.value
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => updateFilter('status', item.value)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex shrink-0 items-baseline gap-1.5 border-b-2 pb-3 pt-3.5 text-sm transition-colors ${
                  active
                    ? 'border-[var(--editor-ink)] font-semibold text-[var(--editor-ink)]'
                    : 'border-transparent text-[var(--stone-gray)] hover:text-[var(--editor-ink)]'
                }`}
              >
                {item.label}
                <span className="font-mono text-[11px] font-normal tabular-nums text-[var(--stone-gray)]">{item.count}</span>
              </button>
            )
          })}
        </nav>

        <div className="flex items-center gap-4 py-2">
          <form onSubmit={handleSearch} className="min-w-0 flex-1 lg:w-60 lg:flex-none">
            <label className="flex h-9 items-center gap-2 border-b border-[var(--editor-line)] text-[var(--stone-gray)] focus-within:border-[var(--editor-ink)]">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
                <circle cx="11" cy="11" r="8"></circle>
                <path d="m21 21-4.35-4.35"></path>
              </svg>
              <span className="sr-only">搜索文章</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索标题、摘要或正文"
                className="min-w-0 flex-1 bg-transparent text-sm text-[var(--editor-ink)] outline-none placeholder:text-[var(--stone-gray)] [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="shrink-0 text-[var(--stone-gray)] transition-colors hover:text-[var(--editor-ink)]"
                  aria-label="清除搜索"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              )}
            </label>
          </form>

          <div className="w-36 shrink-0">
            <Dropdown
              options={categoryOptions}
              value={activeCategory}
              onChange={(value) => updateFilter('category', value)}
              placeholder="全部分类"
              className="w-full"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 pt-3 text-xs text-[var(--stone-gray)]">
        <span className="font-mono">当前结果 {resultCount} 篇</span>
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              router.push('/admin/posts')
            }}
            className="text-[var(--editor-accent)] hover:underline"
          >
            清空筛选
          </button>
        ) : null}
      </div>
    </div>
  )
}
