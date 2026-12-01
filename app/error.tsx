'use client'

import Link from 'next/link'
import { useEffect } from 'react'

export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="page-main flex-1 mx-auto max-w-3xl w-full px-4 sm:px-6 py-14 sm:py-20">
      <h1 className="article-display-title text-3xl sm:text-4xl font-bold leading-tight text-[var(--editor-ink)]">
        这一页出错了
      </h1>
      <p className="mt-4 max-w-prose text-base leading-relaxed text-[var(--editor-muted)]">
        加载时出了点问题，通常重试一次就好。如果一直不行，可以先回首页，稍后再来。
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex items-center rounded-lg bg-[var(--editor-accent)] px-4 py-2 text-sm font-semibold text-[var(--editor-accent-ink)] transition hover:brightness-105"
        >
          重试
        </button>
        <Link
          href="/"
          className="inline-flex items-center rounded-lg border border-[var(--editor-line)] px-4 py-2 text-sm font-medium text-[var(--editor-ink)] transition hover:bg-[var(--editor-panel)]"
        >
          返回首页
        </Link>
      </div>
      {digest && (
        <p className="mt-10 text-xs text-[var(--stone-gray)]">
          错误编号 <code className="font-mono">{digest}</code>
        </p>
      )}
    </main>
  )
}
