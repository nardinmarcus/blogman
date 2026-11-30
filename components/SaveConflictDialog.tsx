'use client'

import { Dialog, DialogTitle } from './Dialog'

interface SaveConflictDialogProps {
  open: boolean
  serverVersion?: number | null
  serverTitle?: string | null
  /** Say explicitly that the local input is kept (inline editor wording). */
  localInputKept?: boolean
  onAdoptServer: () => void | Promise<void>
  onResubmitLocal: () => void | Promise<void>
  onSaveAsNew: () => void | Promise<void>
}

const CHOICES = [
  { key: 'adopt', title: '采用服务器版本', detail: '放弃本机的未确认修改，加载最新服务器内容' },
  { key: 'resubmit', title: '用本机版本重新提报', detail: '以当前服务端版本为基础安全覆盖' },
  { key: 'saveAsNew', title: '另存为新草稿', detail: '不碰服务器版本，把本机内容保存为独立新文章' },
] as const

/**
 * Version conflict on save: autosave is paused and nothing is merged
 * automatically. A forced choice, so Escape and the backdrop do not dismiss it.
 */
export function SaveConflictDialog({
  open,
  serverVersion,
  serverTitle,
  localInputKept = false,
  onAdoptServer,
  onResubmitLocal,
  onSaveAsNew,
}: SaveConflictDialogProps) {
  const handlers = { adopt: onAdoptServer, resubmit: onResubmitLocal, saveAsNew: onSaveAsNew }

  return (
    <Dialog open={open} onClose={() => {}} dismissible={false} className="p-6">
      <div className="flex items-center gap-2">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
        <DialogTitle className="text-base font-semibold text-[var(--editor-ink)]">保存冲突</DialogTitle>
      </div>
      <p className="mt-3 text-sm text-[var(--editor-muted)]">
        这篇文章已在其他设备上被更新（服务器版本{' '}
        <span className="font-semibold text-[var(--editor-ink)] tabular-nums">
          {serverVersion ?? '?'}
        </span>
        {serverTitle ? ` · 《${serverTitle}》` : ''}
        ）。{localInputKept ? '本机输入已保留，' : ''}自动保存已暂停，请选择如何处理：
      </p>
      <div className="mt-5 space-y-2">
        {CHOICES.map((choice) => (
          <button
            key={choice.key}
            type="button"
            onClick={() => void handlers[choice.key]()}
            className="w-full rounded-lg border border-[var(--editor-line)] bg-[var(--editor-soft)] px-4 py-3 text-left text-sm text-[var(--editor-ink)] hover:border-[var(--editor-accent)]/40 transition"
          >
            <span className="font-semibold">{choice.title}</span>
            <span className="mt-0.5 block text-xs text-[var(--editor-muted)]">{choice.detail}</span>
          </button>
        ))}
      </div>
    </Dialog>
  )
}
