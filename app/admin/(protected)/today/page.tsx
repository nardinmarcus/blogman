import Link from 'next/link'
import { getAppCloudflareEnv } from '@/lib/cloudflare'
import { rethrowIfDatabaseMigrationRequired } from '@/lib/database-errors'
import { buildTodayWorkbench } from '@/lib/workbench'
import { listNotifications } from '@/lib/notifications'
import { resolveDeepLink } from '@/lib/deep-link'
import type { TodayWorkbench, WorkbenchEntry, WorkbenchGroupView } from '@/lib/workbench'
import { AlertCircle, ArrowRight, User, Cpu, PenLine } from 'lucide-react'
import { AdminPageHeader, AdminSectionHeader, adminPrimaryActionClass } from '@/components/AdminPageHeader'

export const metadata = { title: '今天工作台' }

function groupCount(workbench: TodayWorkbench | null, group: string) {
  return workbench?.groups.find((g) => g.group === group)?.items.length ?? 0
}

function formatTodayKicker(now: Date) {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long',
  }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}.${get('month')}.${get('day')} · ${get('weekday')}`
}

function todayTitle(workbench: TodayWorkbench | null) {
  const todos = groupCount(workbench, 'author-todos')
  if (!workbench?.projectionEnabled) return '今天'
  if (todos === 0) return '今天没有需要你处理的事。'
  return (
    <>
      今天有 <span className="text-[var(--editor-accent)]">{todos}</span> 件事等你处理。
    </>
  )
}

function todaySummary(workbench: TodayWorkbench | null) {
  if (!workbench) return '暂时读不到工作台数据。'
  if (!workbench.projectionEnabled) return '工作台汇总已关闭，草稿、排期和发布记录不受影响。'
  return groupCount(workbench, 'author-todos') > 0
    ? '先处理下面的待办，其余可以稍后再看。'
    : '草稿、排期和系统任务的情况都在下面。'
}

export default async function TodayWorkbenchPage({
  searchParams,
}: {
  searchParams: Promise<{ focus?: string }>
}) {
  const { focus } = await searchParams
  const env = await getAppCloudflareEnv()
  let workbench: TodayWorkbench | null = null
  let notifications: Awaited<ReturnType<typeof listNotifications>> = []

  if (env?.DB) {
    try {
      ;[workbench, notifications] = await Promise.all([
        buildTodayWorkbench(env.DB),
        listNotifications(env.DB),
      ])
    } catch (error) {
      rethrowIfDatabaseMigrationRequired(error)
      console.error('workbench fetch error:', error)
    }
  }

  // Deep-link focus: re-read current state for the focused entry, never a stale param.
  let focusResolution: Awaited<ReturnType<typeof resolveDeepLink>> | null = null
  if (env?.DB && focus) {
    const [groupSource, sourceType, sourceId] = focus.split(':')
    if (groupSource && sourceType && sourceId) {
      try {
        focusResolution = await resolveDeepLink(env.DB, {
          sourceType: sourceType as 'article' | 'schedule',
          sourceId,
        })
      } catch {
        focusResolution = null
      }
    }
  }

  const groups = workbench?.groups ?? []
  const todos = groups.find((g) => g.group === 'author-todos')
  const listGroups = groups.filter((g) => g.group !== 'author-todos')
  const openNotifications = notifications.filter((n) => n.status === 'open').length
  const showWorkbench = Boolean(workbench?.projectionEnabled)

  return (
    <>
      <AdminPageHeader
        kicker={formatTodayKicker(new Date())}
        title={todayTitle(workbench)}
        description={todaySummary(workbench)}
        actions={
          <Link href="/editor" className={adminPrimaryActionClass}>
            <PenLine className="w-4 h-4" aria-hidden="true" />
            写文章
          </Link>
        }
      />

      <div className="space-y-10 md:space-y-12">
        {focusResolution && (
          <div className="flex flex-wrap items-center gap-3 rounded border border-[var(--editor-line)] bg-[var(--editor-soft)] px-4 py-3">
            {focusResolution.fallback && (
              <span className="text-xs font-medium text-[var(--editor-accent)]">过期深链 · 落到当前实况</span>
            )}
            <span className="text-sm text-[var(--editor-ink)]">{focusResolution.liveTitle}</span>
            <span className="text-xs text-[var(--editor-muted)]">{focusResolution.outcome}</span>
            <Link
              href={focusResolution.navigation.href}
              className="ml-auto inline-flex items-center gap-1 text-sm text-[var(--editor-accent)] hover:underline"
            >
              前往 <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        )}

        {showWorkbench ? (
          <>
            <dl className="grid grid-cols-2 md:grid-cols-4 gap-y-2 border-b border-[var(--editor-line)]">
              {STAT_ITEMS.map((stat, index) => {
                const value = stat.group ? groupCount(workbench, stat.group) : openNotifications
                const alert = stat.alert && value > 0
                return (
                  <div key={stat.label} className={`pb-6 pt-1 ${STAT_CELL_CLASS[index]}`}>
                    <dd
                      className={`text-[32px] md:text-[40px] leading-tight font-semibold tabular-nums ${alert ? 'text-[var(--editor-accent)]' : 'text-[var(--editor-ink)]'}`}
                      style={{ fontFamily: 'var(--workbench-serif)' }}
                    >
                      {value}
                    </dd>
                    <dt className="text-[13px] text-[var(--stone-gray)]">{stat.label}</dt>
                  </div>
                )
              })}
            </dl>

            {todos && todos.items.length > 0 && (
              <section aria-labelledby="today-todos" className="space-y-3.5">
                <div className="flex items-baseline gap-2.5">
                  <h2
                    id="today-todos"
                    className="text-xl font-bold text-[var(--editor-ink)]"
                    style={{ fontFamily: 'var(--workbench-serif)' }}
                  >
                    待你处理
                  </h2>
                  <span className="font-mono text-xs text-[var(--editor-accent)]">{todos.items.length} 项</span>
                </div>
                <ul className="space-y-2">
                  {todos.items.map((item) => (
                    <TodoRow key={item.key} item={item} />
                  ))}
                </ul>
              </section>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-12 gap-y-10">
              {listGroups.map((group) => (
                <GroupList key={group.group} group={group} />
              ))}
            </div>
          </>
        ) : (
          <div className="rounded border border-dashed border-[var(--editor-line)] p-8 text-center text-sm text-[var(--editor-muted)]">
            工作台汇总已关闭。草稿、排期和发布记录不受影响。
          </div>
        )}

        <section aria-labelledby="today-feed">
          <AdminSectionHeader
            id="today-feed"
            title="活动通知"
            count={openNotifications > 0 ? `${openNotifications} 条待处理` : undefined}
            countTone="accent"
          />
          {notifications.length === 0 ? (
            <p className="py-6 text-sm text-[var(--editor-muted)]">暂无活动通知</p>
          ) : (
            <ul>
              {notifications.map((n) => (
                <NotificationRow
                  key={n.id}
                  sourceType={n.source_type}
                  sourceId={n.source_id}
                  title={n.title}
                  detail={n.detail}
                  status={n.status}
                  acknowledged={n.acknowledged === 1}
                  updatedAt={n.updated_at}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}

const STAT_ITEMS: { label: string; group?: string; alert?: boolean }[] = [
  { label: '篇草稿在写', group: 'drafts' },
  { label: '项排期在路上', group: 'schedules' },
  { label: '个任务系统处理中', group: 'system-in-progress' },
  { label: '条通知待处理', alert: true },
]

/** Column rules between stat cells: 2 columns on phones, 4 from md up. */
const STAT_CELL_CLASS = [
  '',
  'pl-5 md:pl-6 border-l border-[var(--editor-line)]',
  'md:pl-6 md:border-l md:border-[var(--editor-line)]',
  'pl-5 md:pl-6 border-l border-[var(--editor-line)]',
]

const GROUP_EMPTY: Record<string, string> = {
  drafts: '没有在写的草稿。',
  schedules: '没有待发布的排期。',
  'system-in-progress': '系统空闲。',
}

/** Workbench timestamps are unix seconds; tolerate milliseconds too. */
function formatStamp(ts: unknown) {
  const n = typeof ts === 'number' ? ts : Number(ts)
  if (!Number.isFinite(n) || n <= 0) return ''
  const ms = n < 1e12 ? n * 1000 : n
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(ms))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('month')}.${get('day')} ${get('hour')}:${get('minute')}`
}

function entryHref(item: WorkbenchEntry) {
  const slug = typeof item.meta.slug === 'string' ? item.meta.slug : null
  if (item.sourceType === 'article' && slug) return `/editor?edit=${encodeURIComponent(slug)}`
  if (item.sourceType === 'schedule') return `/admin/schedule/${encodeURIComponent(item.sourceId)}`
  return `/admin/today?focus=${item.key}`
}

function entryMeta(item: WorkbenchEntry) {
  if (item.group === 'schedules') {
    const at = formatStamp(item.meta.scheduledAt)
    return at ? `定于 ${at}` : item.sourceId
  }
  const at = formatStamp(item.updatedAt)
  return at ? `更新于 ${at}` : item.sourceId
}

const GROUP_ACTION: Record<string, string> = {
  drafts: '继续写',
  schedules: '管理',
  'system-in-progress': '查看',
}

function GroupList({ group }: { group: WorkbenchGroupView }) {
  const headingId = `today-group-${group.group}`
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <AdminSectionHeader
        id={headingId}
        title={group.label}
        count={group.items.length}
        action={
          <span className="inline-flex items-center gap-1 text-[var(--stone-gray)]">
            {group.responsible === 'system' ? <Cpu className="w-3.5 h-3.5" aria-hidden="true" /> : <User className="w-3.5 h-3.5" aria-hidden="true" />}
            {group.responsible === 'system' ? '系统' : '作者'}
          </span>
        }
      />
      {group.items.length === 0 ? (
        <p className="py-4 text-sm text-[var(--editor-muted)]">{GROUP_EMPTY[group.group] ?? '暂无'}</p>
      ) : (
        <ul>
          {group.items.map((item) => (
            <li key={item.key} className="border-b border-[var(--editor-line)]">
              <Link
                href={entryHref(item)}
                className="group flex items-center gap-3 py-3.5 text-[var(--editor-ink)] hover:text-[var(--editor-ink)]"
              >
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[15px] group-hover:text-[var(--editor-accent)] ${item.title ? '' : 'text-[var(--stone-gray)]'}`}>
                    {item.title || '（无标题）'}
                  </span>
                  <span className="block truncate font-mono text-xs text-[var(--stone-gray)]">{entryMeta(item)}</span>
                </span>
                <span className="shrink-0 text-xs font-medium text-[var(--stone-gray)] group-hover:text-[var(--editor-accent)]">
                  {GROUP_ACTION[group.group] ?? '查看'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function TodoRow({ item }: { item: WorkbenchEntry }) {
  const reason = [item.meta.staleReason, item.meta.lastError].find(
    (value): value is string => typeof value === 'string' && value.length > 0,
  )
  const paused = item.meta.status === 'paused'
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded bg-[var(--editor-accent)]/[0.06] px-5 py-4">
      <AlertCircle className="w-5 h-5 shrink-0 text-[var(--editor-accent)]" aria-hidden="true" />
      <div className="min-w-0 flex-[1_1_280px]">
        <p className="font-semibold text-[var(--editor-ink)]" style={{ fontFamily: 'var(--workbench-serif)' }}>
          {item.title || '（无标题）'}
        </p>
        <p className="text-[13px] text-[var(--editor-muted)]">
          {paused ? '排期已暂停' : '排期绑定的版本已过期'}
          {reason ? `：${reason}` : '。'}
          <span className="ml-2 font-mono text-[var(--stone-gray)]">{item.sourceId}</span>
        </p>
      </div>
      <Link
        href={`/admin/schedule/${encodeURIComponent(item.sourceId)}`}
        className="inline-flex h-9 items-center gap-1.5 rounded border border-[var(--editor-accent)] px-3.5 text-sm font-medium text-[var(--editor-accent)] hover:bg-[var(--editor-accent)] hover:text-[var(--editor-accent-ink)] transition-colors"
      >
        处理排期 <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
    </li>
  )
}

function NotificationRow({
  sourceType,
  sourceId,
  title,
  detail,
  status,
  acknowledged,
  updatedAt,
}: {
  sourceType: string
  sourceId: string
  title: string
  detail: string | null
  status: string
  acknowledged: boolean
  updatedAt: number
}) {
  const open = status === 'open'
  return (
    <li className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[96px_56px_minmax(0,1fr)] gap-x-4 gap-y-0.5 items-baseline border-b border-[var(--editor-line)] py-3 text-sm">
      <span className="font-mono text-xs text-[var(--stone-gray)]">{formatStamp(updatedAt)}</span>
      <span className={`text-xs font-medium ${open ? 'text-[var(--editor-accent)]' : 'text-[var(--stone-gray)]'}`}>
        {open ? '待处理' : '已解决'}
      </span>
      <span className="min-w-0">
        <span className="block text-[var(--editor-ink)]">{title}</span>
        {detail && <span className="block truncate text-xs text-[var(--editor-muted)]">{detail}</span>}
        <span className="block font-mono text-[11px] text-[var(--stone-gray)]">
          {sourceType}:{sourceId}
          {acknowledged ? ' · 已读' : ''}
        </span>
      </span>
    </li>
  )
}
