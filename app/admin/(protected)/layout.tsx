import { cookies } from 'next/headers'
import { isAdminAuthenticated, COOKIE_NAME } from '@/lib/admin-auth'
import Link from 'next/link'
import { MobileAdminNav } from '@/components/MobileAdminNav'
import { AdminNavMenu } from '@/components/AdminNavMenu'
import { AdminSidebar } from '@/components/AdminSidebar'
import { AdminLoginRedirect } from '@/components/AdminLoginRedirect'

export const dynamic = 'force-dynamic'

export default async function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value

  if (!(await isAdminAuthenticated(token))) {
    // B8-01 — unauthenticated deep links keep their target: a client-side guard
    // preserves the original path+query into redirect_to, and the page subtree
    // is never executed, so no data is fetched and no command can run.
    return <AdminLoginRedirect />
  }

  return (
    <div data-theme-scope="workbench" className="min-h-screen bg-[var(--background)] text-[var(--editor-ink)] md:flex pb-16 md:pb-0">
      <AdminSidebar />

      {/* B8-01 — mobile keeps a compact top bar; 设置 / 查看博客 / 退出 live in its overflow menu. */}
      <header className="md:hidden sticky top-0 z-40 bg-[var(--editor-panel)] border-b border-[var(--editor-line)]">
        <div className="px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-[var(--editor-ink)]">
            <span
              aria-hidden="true"
              className="grid h-6 w-6 place-items-center rounded-[3px] bg-[var(--editor-accent)] text-[13px] font-bold text-[var(--editor-accent-ink)]"
              style={{ fontFamily: 'var(--workbench-serif)' }}
            >
              木
            </span>
            <span className="text-lg font-bold" style={{ fontFamily: 'var(--workbench-serif)' }}>Namoo</span>
          </Link>
          <AdminNavMenu />
        </div>
      </header>

      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-6xl w-full px-4 sm:px-8 lg:px-14 py-8 md:py-12 pb-20 md:pb-16">{children}</div>
      </main>

      {/* B8-01 — mobile bottom navigation: 今天/文章/新建. */}
      <MobileAdminNav />
    </div>
  )
}
