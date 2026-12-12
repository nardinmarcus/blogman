'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ExternalLink, FileText, Folder, LogOut, Menu, PenLine, SlidersHorizontal, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Dialog } from '@/components/Dialog'

interface SidebarItem {
  href: string
  label: string
  icon: LucideIcon
}

const ITEMS: SidebarItem[] = [
  { href: '/admin/posts', label: '文章', icon: FileText },
  { href: '/admin/categories', label: '分类', icon: Folder },
  { href: '/admin/settings', label: '设置', icon: SlidersHorizontal },
]

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function SidebarContent({
  pathname,
  onLogout,
  onNavigate,
  onClose,
}: {
  pathname: string
  onLogout: () => void
  onNavigate?: () => void
  onClose?: () => void
}) {
  const rowCls =
    'flex items-center gap-3 min-h-10 px-2.5 rounded text-[15px] transition-colors duration-150'
  const idleCls = 'text-[var(--editor-muted)] hover:bg-[var(--editor-soft)] hover:text-[var(--editor-ink)]'

  return (
    <>
      <div className="flex items-center gap-2.5 px-2.5">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex flex-1 items-center gap-2.5 text-[var(--editor-ink)] hover:text-[var(--editor-ink)]"
        >
          <span
            aria-hidden="true"
            className="grid h-7 w-7 place-items-center rounded-[3px] bg-[var(--editor-accent)] text-[15px] font-bold text-[var(--editor-accent-ink)]"
            style={{ fontFamily: 'var(--workbench-serif)' }}
          >
            木
          </span>
          <span className="text-[19px] font-bold tracking-wide" style={{ fontFamily: 'var(--workbench-serif)' }}>
            Namoo
          </span>
          {!onClose && (
            <span className="ml-auto font-mono text-[11px] tracking-widest text-[var(--stone-gray)]">ADMIN</span>
          )}
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭导航菜单"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--editor-muted)] transition-colors hover:bg-[var(--editor-soft)] hover:text-[var(--editor-ink)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <Link
        href="/editor"
        onClick={onNavigate}
        className="inline-flex h-10 items-center justify-center gap-2 rounded border border-[var(--editor-line)] text-sm font-medium text-[var(--editor-ink)] transition-colors hover:border-[var(--editor-ink)] hover:text-[var(--editor-ink)]"
      >
        <PenLine className="h-4 w-4 text-[var(--editor-accent)]" aria-hidden="true" />
        写文章
      </Link>

      <nav aria-label="后台导航" className="flex flex-col gap-0.5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href)
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={`${rowCls} ${
                active ? 'bg-[var(--editor-soft)] font-semibold text-[var(--editor-ink)]' : idleCls
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] ${active ? 'text-[var(--editor-accent)]' : ''}`}
                strokeWidth={1.6}
                aria-hidden="true"
              />
              {label}
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-0.5 border-t border-[var(--editor-line)] pt-4">
        <Link href="/" onClick={onNavigate} className={`${rowCls} text-sm ${idleCls}`}>
          <ExternalLink className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          查看博客
        </Link>
        <button type="button" onClick={onLogout} className={`${rowCls} w-full text-left text-sm ${idleCls}`}>
          <LogOut className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          退出登录
        </button>
      </div>
    </>
  )
}

/**
 * Admin navigation: a quiet left rail on desktop (md and up) and a slide-out
 * left drawer built on Dialog triggered from the mobile top bar on smaller viewports.
 */
export function AdminSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)

  // Close drawer when route changes
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  // Close drawer if viewport grows into desktop breakpoint
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(min-width: 768px)')
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileOpen(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const logout = async () => {
    setMobileOpen(false)
    await fetch('/api/admin/logout', { method: 'POST' })
    router.push('/admin/login')
    router.refresh()
  }

  return (
    <>
      {/* Mobile top bar with left drawer trigger */}
      <header className="md:hidden sticky top-0 z-40 bg-[var(--editor-panel)] border-b border-[var(--editor-line)]">
        <div className="px-3 h-14 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="打开导航菜单"
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--editor-muted)] transition-colors hover:bg-[var(--editor-soft)] hover:text-[var(--editor-ink)]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <Link href="/" className="flex items-center gap-2 text-[var(--editor-ink)]">
            <span
              aria-hidden="true"
              className="grid h-6 w-6 place-items-center rounded-[3px] bg-[var(--editor-accent)] text-[13px] font-bold text-[var(--editor-accent-ink)]"
              style={{ fontFamily: 'var(--workbench-serif)' }}
            >
              木
            </span>
            <span className="text-lg font-bold" style={{ fontFamily: 'var(--workbench-serif)' }}>
              Namoo
            </span>
          </Link>
        </div>
      </header>

      {/* Mobile slide-out left sidebar (via shared Dialog shell) */}
      <Dialog
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        placement="left"
        label="后台导航侧边栏"
        className="flex flex-col gap-8 overflow-y-auto px-4 pt-6 pb-6"
      >
        <SidebarContent
          pathname={pathname}
          onLogout={logout}
          onNavigate={() => setMobileOpen(false)}
          onClose={() => setMobileOpen(false)}
        />
      </Dialog>

      {/* Desktop fixed left sidebar */}
      <aside className="hidden md:flex sticky top-0 h-screen w-56 shrink-0 flex-col gap-8 border-r border-[var(--editor-line)] bg-[var(--editor-panel)] px-4 pt-7 pb-6">
        <SidebarContent pathname={pathname} onLogout={logout} />
      </aside>
    </>
  )
}
