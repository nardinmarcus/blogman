import type { ReactNode } from 'react'

/**
 * Shared admin page header (墨与朱砂 workbench): optional mono kicker, a serif
 * title, one plain-language line, page actions on the right, closed by an ink rule.
 */
export function AdminPageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="mb-8 md:mb-10 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-[var(--workbench-rule-strong)] pb-6 md:pb-7">
      <div className="min-w-0 space-y-2">
        {kicker && (
          <div className="font-mono text-xs tracking-wider text-[var(--stone-gray)]">{kicker}</div>
        )}
        <h1
          className="text-[28px] md:text-[36px] leading-tight font-bold text-[var(--editor-ink)]"
          style={{ fontFamily: 'var(--workbench-serif)' }}
        >
          {title}
        </h1>
        {description && <div className="text-sm md:text-[15px] text-[var(--editor-muted)]">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  )
}

/** The primary "写文章" action in page headers; hidden on mobile, where the bottom bar has 新建. */
export const adminPrimaryActionClass =
  'hidden md:inline-flex h-10 items-center gap-2 rounded px-4 text-sm font-medium bg-[var(--editor-accent)] text-[var(--editor-accent-ink)] hover:bg-[var(--editor-accent-strong)] hover:text-[var(--editor-accent-ink)] transition-colors'
