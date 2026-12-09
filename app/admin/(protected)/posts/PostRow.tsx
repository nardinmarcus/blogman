'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Eye, Link2, Edit, Pin, PinOff, EyeOff, Eye as EyeIcon, Lock, Unlock, Check, FileText, Trash2, MoreHorizontal } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useToast } from '@/components/Toast'
import { Modal } from '@/components/Modal'
import { PasswordModal } from '@/components/PasswordModal'
import { Dropdown } from '@/components/Dropdown'
import { useArticleCommand } from '@/lib/article-command-client'
import { publishNow } from '@/lib/publish-now'
import type { ArticleCommandRequest } from '@/lib/article-command-client'
import { publicationActionCopy, resolvePublicationIntent } from '@/lib/publication-intent'
import { getSiteUrl } from '@/lib/site-config'
import type { AdminListPost } from './page'

interface PostRowProps {
  post: AdminListPost
  categories: string[]
  preferMenuUp?: boolean
  selected?: boolean
  onSelectChange?: () => void
}

/** Desktop column template shared by the list header and each row. */
export const POST_ROW_GRID = 'grid-cols-[20px_minmax(0,1fr)_76px_132px_84px_132px]'

/** Inline mono flags after a title: 置顶 / 加密 / 仅链接. */
function PostFlags({ post }: { post: AdminListPost }) {
  if (post.is_pinned !== 1 && !post.password && post.is_hidden !== 1) return null
  return (
    <span className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
      {post.is_pinned === 1 && (
        <span className="inline-flex items-center gap-0.5 text-[var(--editor-accent)]">
          <Pin className="h-3 w-3" aria-hidden="true" />置顶
        </span>
      )}
      {post.password && (
        <span className="inline-flex items-center gap-0.5 text-[var(--stone-gray)]">
          <Lock className="h-3 w-3" aria-hidden="true" />加密
        </span>
      )}
      {post.is_hidden === 1 && (
        <span className="inline-flex items-center gap-0.5 text-[var(--stone-gray)]">
          <EyeOff className="h-3 w-3" aria-hidden="true" />仅链接
        </span>
      )}
    </span>
  )
}

function formatDate(ts: number) {
  const date = new Date(ts * 1000)
  const now = new Date()
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return '今天'
  if (diffDays === 1) return '昨天'
  if (diffDays < 7) return `${diffDays}天前`

  return date.toLocaleDateString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
  })
}

export function PostRow({ post, categories, preferMenuUp = false, selected = false, onSelectChange }: PostRowProps) {
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showPinModal, setShowPinModal] = useState(false)
  const [showHiddenModal, setShowHiddenModal] = useState(false)
  const [showStatusModal, setShowStatusModal] = useState(false)
  const [showMoreMenu, setShowMoreMenu] = useState(false)

  const router = useRouter()
  const toast = useToast()

  // B2-06 — every list write goes through the Article Command Client seam
  // (expected version + operation id). Rows without versioned authority are
  // refused inside the module (ADR 0011 — the legacy PUT bypass is retired).
  const { run: runCommand, loading } = useArticleCommand({
    target: { slug: post.slug, articleId: post.articleId, expectedVersion: post.version },
  })

  /** Execute one typed list command; conflicts surface via toast + refresh. */
  const run = async (request: ArticleCommandRequest, successMsg: string): Promise<boolean> => {
    const result = await runCommand(request, { successMsg })
    return result.ok
  }

  const siteUrl = getSiteUrl()
  const baseArticleUrl = `${siteUrl}/${post.slug}`
  const articleUrl = post.password
    ? `${baseArticleUrl}?pwd=${post.password}`
    : baseArticleUrl

  const isDeleted = post.status === 'deleted'
  const statusLabel = isDeleted ? '已删除' : post.status === 'published' ? '已发布' : '草稿'
  const statusInkClass = isDeleted
    ? 'text-[var(--stone-gray)]'
    : post.status === 'published'
      ? 'text-success'
      : 'text-warning'
  const statusDotClass = isDeleted ? 'bg-[var(--stone-gray)]' : post.status === 'published' ? 'bg-success' : 'bg-warning'
  const menuButtonClass =
    'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--editor-ink)] transition-colors hover:bg-[var(--editor-soft)] disabled:cursor-not-allowed disabled:opacity-50'
  const menuVerticalClass = preferMenuUp ? 'bottom-full mb-2' : 'top-full mt-2'
  const desktopMenuClass = `absolute right-0 z-30 w-48 rounded-xl border border-[var(--editor-line)] bg-[var(--editor-panel)] p-1 shadow-xl ${menuVerticalClass}`
  const mobileMenuClass = `absolute right-0 z-30 w-48 rounded-xl border border-[var(--editor-line)] bg-[var(--editor-panel)] p-1 shadow-xl ${menuVerticalClass}`

  const handleMoreAction = (action: () => void) => {
    setShowMoreMenu(false)
    action()
  }

  // 分类选项
  const categoryOptions = [
    { value: '', label: '未分类' },
    ...categories.map((cat) => ({ value: cat, label: cat })),
  ]

  // Publication Intent——文案与动作同源，分叉不可表达。
  const publicationFacts = {
    articleId: post.articleId,
    expectedVersion: post.version,
    formalPublished: post.formalPublished,
    status: post.status,
  }
  const actionCopy = publicationActionCopy(publicationFacts)
  const publishLabel = actionCopy.label

  // 查看文章
  const handleView = () => {
    window.open(articleUrl, '_blank')
  }

  // 复制链接
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(articleUrl)
      toast.success(post.password ? '已复制带密码的链接' : '已复制链接')
    } catch {
      toast.error('复制失败')
    }
  }

  // 更新分类
  const handleCategoryChange = async (newCategory: string) => {
    const ok = await run({ action: 'setCategory', category: newCategory || null }, '分类已更新')
    if (ok) router.refresh()
  }

  // 置顶切换
  const handlePinToggle = async () => {
    const newPinned = post.is_pinned === 1 ? 0 : 1
    const ok = await run({ action: 'setPinned', is_pinned: newPinned }, newPinned === 1 ? '已置顶' : '已取消置顶')
    if (ok) {
      setShowPinModal(false)
      router.refresh()
    }
    return ok
  }

  // 隐藏切换
  const handleHiddenToggle = async () => {
    const newHidden = post.is_hidden === 1 ? 0 : 1
    const ok = await run({ action: 'setHidden', is_hidden: newHidden }, newHidden === 1 ? '已隐藏' : '已取消隐藏')
    if (ok) {
      setShowHiddenModal(false)
      router.refresh()
    }
    return ok
  }

  // 状态切换（上/下公共面）—— Publication Intent 唯一映射：
  //   · 从未正式发布（含临时发布态）→ 直接走首次发布内核（服务端复核版本与
  //     阻塞项后 confirm），绝不走临时命令；
  //   · 曾正式发布 → unpublish / relive 生命周期命令；
  //   · 无版本化权限 → 客户端拒绝（ADR 0011：旁路已退役）。
  const handleStatusToggle = async () => {
    const intent = resolvePublicationIntent(publicationFacts)
    if (intent.kind === 'refused') {
      toast.error(intent.message)
      setShowStatusModal(false)
      return false
    }
    if (intent.kind === 'first-publish') {
      // 首次上线：共享 #33/#34 发布内核（服务端 prepare/confirm）。
      const published = await publishNow(intent.articleId)
      if (published.ok) {
        toast.success('已发布')
        setShowStatusModal(false)
        router.refresh()
        return true
      }
      toast.error(published.message)
      return false
    }
    const ok = await run(intent.request, intent.successMsg)
    if (ok) {
      setShowStatusModal(false)
      router.refresh()
    }
    return ok
  }

  // 软删除
  const handleSoftDelete = async () => {
    const ok = await run({ action: 'softDelete' }, '已删除（可恢复）')
    if (ok) {
      setShowDeleteModal(false)
      router.refresh()
    }
    return ok
  }

  // 恢复
  const handleRestore = async () => {
    const ok = await run({ action: 'restore' }, '已恢复为草稿')
    if (ok) router.refresh()
  }

  return (
    <>
      {/* 桌面端 */}
      <div className={`hidden md:grid ${POST_ROW_GRID} items-center gap-4 py-3.5 transition-colors hover:bg-[var(--editor-soft)]/60`}>
        {/* 选择列 */}
        <span className="flex items-center">
          {onSelectChange && (
            <input
              type="checkbox"
              checked={selected}
              onChange={() => onSelectChange()}
              className="h-[15px] w-[15px] accent-[var(--editor-ink)]"
              aria-label={`选择 ${post.title}`}
            />
          )}
        </span>

        {/* 标题列 */}
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href={`/editor?edit=${post.slug}`}
              className="block min-w-0 truncate text-base font-semibold text-[var(--editor-ink)] transition-colors hover:text-[var(--editor-accent)]"
              style={{ fontFamily: 'var(--workbench-serif)' }}
            >
              {post.title}
            </Link>
            <PostFlags post={post} />
          </div>
          <div className="truncate font-mono text-xs text-[var(--stone-gray)]">/{post.slug}</div>
        </div>

        {/* 状态列 */}
        <span className={`inline-flex items-center gap-2 text-[13px] ${statusInkClass}`}>
          <span aria-hidden="true" className={`h-[7px] w-[7px] rounded-[1px] ${statusDotClass}`} />
          {statusLabel}
        </span>

        {/* 分类列 */}
        <div className="flex items-center">
          <Dropdown
            options={categoryOptions}
            value={post.category || ''}
            onChange={handleCategoryChange}
            placeholder="未分类"
            className="w-full"
            disabled={loading || isDeleted}
          />
        </div>

        {/* 日期/阅读列 */}
        <div className="flex flex-col items-end font-mono text-xs leading-5 text-[var(--stone-gray)]">
          <span>{formatDate(post.published_at)}</span>
          <span className="tabular-nums">{post.view_count.toLocaleString()} 阅读</span>
        </div>

        {/* 操作列 */}
        <div className="flex items-center justify-end gap-1">
          {isDeleted ? (
            <button
              type="button"
              onClick={handleRestore}
              disabled={loading}
              className="p-1.5 rounded hover:bg-[var(--editor-soft)] transition-colors disabled:opacity-50"
              title="恢复"
            >
              <Check className="w-4 h-4 text-success" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleView}
                className="p-1.5 rounded hover:bg-[var(--editor-soft)] transition-colors"
                title="查看文章"
              >
                <Eye className="w-4 h-4 text-[var(--stone-gray)]" />
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="p-1.5 rounded hover:bg-[var(--editor-soft)] transition-colors"
                title="复制链接"
              >
                <Link2 className="w-4 h-4 text-[var(--stone-gray)]" />
              </button>
              <Link
                href={`/editor?edit=${post.slug}`}
                className="p-1.5 rounded hover:bg-[var(--editor-soft)] transition-colors"
                title="编辑"
              >
                <Edit className="w-4 h-4 text-[var(--stone-gray)]" />
              </Link>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowMoreMenu((value) => !value)}
                  disabled={loading}
                  aria-expanded={showMoreMenu}
                  aria-label="更多操作"
                  className="p-1.5 rounded hover:bg-[var(--editor-soft)] transition-colors disabled:opacity-50"
                  title="更多操作"
                >
                  <MoreHorizontal className="w-4 h-4 text-[var(--stone-gray)]" />
                </button>
                {showMoreMenu && (
                  <div className={desktopMenuClass}>
                    <button
                      type="button"
                      onClick={() => handleMoreAction(() => setShowPinModal(true))}
                      disabled={loading}
                      className={menuButtonClass}
                    >
                      {post.is_pinned === 1 ? (
                        <PinOff className="w-4 h-4 text-[var(--editor-accent)]" />
                      ) : (
                        <Pin className="w-4 h-4 text-[var(--stone-gray)]" />
                      )}
                      <span>{post.is_pinned === 1 ? '取消置顶' : '置顶文章'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoreAction(() => setShowHiddenModal(true))}
                      disabled={loading}
                      className={menuButtonClass}
                    >
                      {post.is_hidden === 1 ? (
                        <EyeOff className="w-4 h-4 text-[var(--stone-gray)]" />
                      ) : (
                        <EyeIcon className="w-4 h-4 text-[var(--stone-gray)]" />
                      )}
                      <span>{post.is_hidden === 1 ? '取消隐藏' : '隐藏文章'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoreAction(() => setShowPasswordModal(true))}
                      className={menuButtonClass}
                    >
                      {post.password ? (
                        <Lock className="w-4 h-4 text-[var(--editor-accent)]" />
                      ) : (
                        <Unlock className="w-4 h-4 text-[var(--stone-gray)]" />
                      )}
                      <span>{post.password ? '管理密码' : '设置密码'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoreAction(() => setShowStatusModal(true))}
                      disabled={loading}
                      className={menuButtonClass}
                    >
                      {post.status === 'published' ? (
                        <FileText className="w-4 h-4 text-warning" />
                      ) : (
                        <Check className="w-4 h-4 text-success" />
                      )}
                      <span>{publishLabel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoreAction(() => setShowDeleteModal(true))}
                      disabled={loading}
                      className={`${menuButtonClass} text-danger hover:bg-danger/10`}
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>删除文章</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 移动端 */}
      <div className="md:hidden py-4">
        <div className="flex items-start gap-3">
          {onSelectChange && (
            <span className="flex-shrink-0 pt-1">
              <input
                type="checkbox"
                checked={selected}
                onChange={() => onSelectChange()}
                className="h-[15px] w-[15px] accent-[var(--editor-ink)]"
                aria-label={`选择 ${post.title}`}
              />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <Link
              href={`/editor?edit=${post.slug}`}
              className="line-clamp-2 text-base font-semibold text-[var(--editor-ink)] transition-colors hover:text-[var(--editor-accent)]"
              style={{ fontFamily: 'var(--workbench-serif)' }}
            >
              {post.title}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className={`inline-flex items-center gap-1.5 ${statusInkClass}`}>
                <span aria-hidden="true" className={`h-[7px] w-[7px] rounded-[1px] ${statusDotClass}`} />
                {statusLabel}
              </span>
              <PostFlags post={post} />
              <span className="font-mono text-[var(--stone-gray)]">
                {formatDate(post.published_at)} · {post.view_count.toLocaleString()} 阅读
              </span>
            </div>
          </div>
        </div>

        <div className={`mt-3 flex items-center gap-2 ${onSelectChange ? 'ml-[27px]' : ''}`}>
          <div className="w-32">
            <Dropdown
              options={categoryOptions}
              value={post.category || ''}
              onChange={handleCategoryChange}
              placeholder="未分类"
              className="w-full"
              disabled={loading || isDeleted}
            />
          </div>
          <div className="ml-auto flex items-center gap-1">
            {isDeleted ? (
              <button
                type="button"
                onClick={handleRestore}
                disabled={loading}
                className="p-1.5 rounded hover:bg-[var(--editor-soft)] transition-colors disabled:opacity-50"
                title="恢复"
              >
                <Check className="w-4 h-4 text-success" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleView}
                  className="p-1.5 rounded hover:bg-[var(--editor-soft)] transition-colors"
                  aria-label="查看文章"
                >
                  <Eye className="w-4 h-4 text-[var(--stone-gray)]" />
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="p-1.5 rounded hover:bg-[var(--editor-soft)] transition-colors"
                  aria-label="复制链接"
                >
                  <Link2 className="w-4 h-4 text-[var(--stone-gray)]" />
                </button>
                <Link
                  href={`/editor?edit=${post.slug}`}
                  className="p-1.5 rounded hover:bg-[var(--editor-soft)] transition-colors"
                  aria-label="编辑"
                >
                  <Edit className="w-4 h-4 text-[var(--stone-gray)]" />
                </Link>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowMoreMenu((value) => !value)}
                    disabled={loading}
                    aria-expanded={showMoreMenu}
                    aria-label="更多操作"
                    className="p-1.5 rounded hover:bg-[var(--editor-soft)] transition-colors disabled:opacity-50"
                  >
                    <MoreHorizontal className="w-4 h-4 text-[var(--stone-gray)]" />
                  </button>
                  {showMoreMenu && (
                    <div className={mobileMenuClass}>
                      <button
                        type="button"
                        onClick={() => handleMoreAction(() => setShowPinModal(true))}
                        disabled={loading}
                        className={menuButtonClass}
                      >
                        {post.is_pinned === 1 ? (
                          <PinOff className="w-4 h-4 text-[var(--editor-accent)]" />
                        ) : (
                          <Pin className="w-4 h-4 text-[var(--stone-gray)]" />
                        )}
                        <span>{post.is_pinned === 1 ? '取消置顶' : '置顶文章'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoreAction(() => setShowHiddenModal(true))}
                        disabled={loading}
                        className={menuButtonClass}
                      >
                        {post.is_hidden === 1 ? (
                          <EyeOff className="w-4 h-4 text-[var(--stone-gray)]" />
                        ) : (
                          <EyeIcon className="w-4 h-4 text-[var(--stone-gray)]" />
                        )}
                        <span>{post.is_hidden === 1 ? '取消隐藏' : '隐藏文章'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoreAction(() => setShowPasswordModal(true))}
                        className={menuButtonClass}
                      >
                        {post.password ? (
                          <Lock className="w-4 h-4 text-[var(--editor-accent)]" />
                        ) : (
                          <Unlock className="w-4 h-4 text-[var(--stone-gray)]" />
                        )}
                        <span>{post.password ? '管理密码' : '设置密码'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoreAction(() => setShowStatusModal(true))}
                        disabled={loading}
                        className={menuButtonClass}
                      >
                        {post.status === 'published' ? (
                          <FileText className="w-4 h-4 text-warning" />
                        ) : (
                          <Check className="w-4 h-4 text-success" />
                        )}
                        <span>{publishLabel}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoreAction(() => setShowDeleteModal(true))}
                        disabled={loading}
                        className={`${menuButtonClass} text-danger hover:bg-danger/10`}
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>删除文章</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <PasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        slug={post.slug}
        articleId={post.articleId}
        version={post.version}
        currentPassword={post.password}
        articleUrl={baseArticleUrl}
      />

      <Modal
        isOpen={showPinModal}
        onClose={() => setShowPinModal(false)}
        onConfirm={handlePinToggle}
        title={post.is_pinned === 1 ? '取消置顶' : '置顶文章'}
        description={post.is_pinned === 1 ? '确定要取消置顶吗？' : '置顶后文章将显示在列表顶部。'}
        confirmText="确认"
        type="info"
      />

      <Modal
        isOpen={showHiddenModal}
        onClose={() => setShowHiddenModal(false)}
        onConfirm={handleHiddenToggle}
        title={post.is_hidden === 1 ? '取消隐藏' : '隐藏文章'}
        description={
          post.is_hidden === 1
            ? '取消隐藏后，文章将重新出现在首页、RSS 和搜索结果中。'
            : '隐藏后，文章不会在首页、RSS 和搜索中显示，但可以通过直接链接访问。'
        }
        confirmText="确认"
        type="info"
      />

      <Modal
        isOpen={showStatusModal}
        onClose={() => setShowStatusModal(false)}
        onConfirm={handleStatusToggle}
        title={actionCopy.modalTitle}
        description={actionCopy.modalDescription}
        confirmText="确认"
        type="info"
      />

      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleSoftDelete}
        title="删除文章"
        description={`确定要删除「${post.title}」吗？删除后可以在已删除列表中恢复。`}
        confirmText="删除"
        type="warning"
      />
    </>
  )
}
