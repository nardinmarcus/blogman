'use client'

import { useState, useId } from 'react'
import { useToast } from './Toast'
import { Dialog, DialogHeader } from './Dialog'
import { useArticleCommand } from '@/lib/article-command-client'
import { generatePassword } from '@/lib/password'

interface PasswordModalProps {
  isOpen: boolean
  onClose: () => void
  slug: string
  /** B2-06 — set when under versioned authority; otherwise the legacy PUT is used. */
  articleId?: number | null
  version?: number | null
  currentPassword: string | null
  articleUrl: string
}

export function PasswordModal({
  isOpen,
  onClose,
  slug,
  articleId = null,
  version = null,
  currentPassword,
  articleUrl,
}: PasswordModalProps) {
  const fieldId = useId()
  const [password, setPassword] = useState(currentPassword || '')
  const [copied, setCopied] = useState<'url' | 'password' | null>(null)
  const toast = useToast()
  const { run, loading } = useArticleCommand({
    target: { slug, articleId: articleId ?? null, expectedVersion: version ?? null },
  })

  const isEncrypted = !!currentPassword

  const handleToggleEncryption = async () => {
    const newPassword = isEncrypted ? null : generatePassword()
    // The hook toasts and refreshes on every settled outcome — a conflict now
    // hard-reloads instead of leaving this modal on a stale `version` prop
    // (retrying against a stale precondition can only re-conflict).
    const result = await run(
      { action: 'setPassword', password: newPassword },
      {
        successMsg: newPassword ? '已启用密码保护' : '已取消密码保护',
        refresh: 'reload',
      },
    )
    if (result.ok) {
      if (newPassword) {
        setPassword(newPassword)
      } else {
        setPassword('')
        onClose()
      }
    }
  }

  const copyToClipboard = async (text: string, type: 'url' | 'password') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(type)
      toast.success('已复制到剪贴板')
      setTimeout(() => setCopied(null), 2000)
    } catch {
      toast.error('复制失败')
    }
  }

  const fullUrl = password
    ? `${articleUrl}?pwd=${encodeURIComponent(password)}`
    : articleUrl

  return (
    <Dialog open={isOpen} onClose={onClose}>
      <DialogHeader title="密码保护" onClose={onClose} />

      {/* Body */}
      <div className="px-6 pb-6 space-y-4">
        {isEncrypted ? (
          <>
            <div>
              <label htmlFor={`${fieldId}-0`} className="block text-xs font-medium text-[var(--editor-muted)] mb-2">
                访问密码
              </label>
              <div className="flex gap-2">
                <input id={`${fieldId}-0`}
                  type="text"
                  value={password}
                  readOnly
                  className="flex-1 px-3 py-2 text-sm rounded-md border border-[var(--editor-line)] bg-[var(--editor-soft)] text-[var(--editor-ink)]"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(password, 'password')}
                  className="px-3 py-2 text-sm rounded-md border border-[var(--editor-line)] bg-[var(--background)] text-[var(--editor-ink)] hover:bg-[var(--editor-soft)] transition-colors"
                >
                  {copied === 'password' ? '✓' : '复制'}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor={`${fieldId}-2`} className="block text-xs font-medium text-[var(--editor-muted)] mb-2">
                分享链接（含密码）
              </label>
              <div className="flex gap-2">
                <input id={`${fieldId}-2`}
                  type="text"
                  value={fullUrl}
                  readOnly
                  className="flex-1 px-3 py-2 text-xs rounded-md border border-[var(--editor-line)] bg-[var(--editor-soft)] text-[var(--editor-muted)] font-mono"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(fullUrl, 'url')}
                  className="px-3 py-2 text-sm rounded-md border border-[var(--editor-line)] bg-[var(--background)] text-[var(--editor-ink)] hover:bg-[var(--editor-soft)] transition-colors"
                >
                  {copied === 'url' ? '✓' : '复制'}
                </button>
              </div>
              <p className="mt-2 text-xs text-[var(--stone-gray)]">
                链接中已包含密码，可直接访问
              </p>
            </div>

            <button
              type="button"
              onClick={handleToggleEncryption}
              disabled={loading}
              className="w-full px-4 py-2 text-sm font-medium text-danger border border-danger/30 rounded-lg hover:bg-danger/10 transition-colors disabled:opacity-50"
            >
              {loading ? '处理中...' : '取消密码保护'}
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-[var(--editor-muted)]">
              启用密码保护后，文章将不会在首页、RSS 和搜索结果中显示，只能通过直接链接+密码访问。
            </p>
            <button
              type="button"
              onClick={handleToggleEncryption}
              disabled={loading}
              className="w-full px-4 py-2 text-sm font-semibold bg-[var(--editor-accent)] text-[var(--editor-accent-ink)] rounded-lg hover:brightness-105 transition-all disabled:opacity-50"
            >
              {loading ? '处理中...' : '启用密码保护'}
            </button>
          </>
        )}
      </div>
    </Dialog>
  )
}
