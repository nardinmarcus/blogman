'use client'

import Link from 'next/link'
import { useEffect } from 'react'

// Replaces the root layout, so globals.css and the theme tokens are absent:
// the page carries its own minimal styles in the default theme's colours.
const STYLES = `
  :root { color-scheme: light dark; --bg: #f5f4ed; --ink: #141413; --muted: #5e5d59; --accent: #b15230; --accent-ink: #faf9f5; --line: #e8e6dc; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #0f1115; --ink: #e8ecf3; --muted: #a5b0c5; --accent: #e08a67; --accent-ink: #151a23; --line: #2a3243; }
  }
  body { margin: 0; min-height: 100vh; background: var(--bg); color: var(--ink); font-family: system-ui, -apple-system, "PingFang SC", "Noto Sans SC", sans-serif; }
  main { max-width: 42rem; margin: 0 auto; padding: 5rem 1.5rem; }
  h1 { font-family: Georgia, "Noto Serif SC", serif; font-size: 2rem; line-height: 1.25; margin: 0; }
  p { color: var(--muted); line-height: 1.7; margin: 1rem 0 0; }
  .actions { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 2rem; }
  .actions > * { font: inherit; font-size: 0.875rem; font-weight: 600; padding: 0.5rem 1rem; border-radius: 0.5rem; cursor: pointer; text-decoration: none; }
  .primary { background: var(--accent); color: var(--accent-ink); border: 0; }
  .secondary { background: transparent; color: var(--ink); border: 1px solid var(--line); }
  .digest { font-size: 0.75rem; margin-top: 2.5rem; }
`

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html lang="zh-CN">
      <body>
        <title>出错了 · Namoo</title>
        <style dangerouslySetInnerHTML={{ __html: STYLES }} />
        <main>
          <h1>网站暂时出错了</h1>
          <p>页面没能加载出来，通常重试一次就好。如果一直不行，请稍后再来。</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => retry()}>
              重试
            </button>
            <Link className="secondary" href="/">
              返回首页
            </Link>
          </div>
          {digest && <p className="digest">错误编号 {digest}</p>}
        </main>
      </body>
    </html>
  )
}
