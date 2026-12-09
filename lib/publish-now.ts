/**
 * One-click publish from the editor / post list.
 *
 * Replaces the separate full-page confirmation step: it reads the authoritative
 * confirmation from the server, then confirms the exact version it just read.
 * The server kernels still re-verify version / path / lifecycle, so a drift
 * between the two calls surfaces as an error instead of publishing stale content.
 */

import { CONFIRM_BLOCKER_LABELS, failingConfirmBlockers } from '@/lib/mobile-publish/model'
import type { MobileConfirmResult } from '@/lib/mobile-publish/kernel'
import type { MobilePublishConfirmation } from '@/lib/mobile-publish/view'

export type PublishNowResult =
  | { ok: true; publicUrl: string | null }
  | { ok: false; message: string }

export async function publishNow(articleId: number): Promise<PublishNowResult> {
  try {
    const readRes = await fetch(`/api/mobile/publish?articleId=${encodeURIComponent(String(articleId))}`)
    if (!readRes.ok) return { ok: false, message: '读取发布状态失败' }
    const { confirmation: conf } = (await readRes.json()) as { confirmation: MobilePublishConfirmation | null }
    if (!conf) return { ok: false, message: '文章不存在' }
    if (conf.path === 'already') return { ok: true, publicUrl: conf.publicUrl }
    if (conf.path === 'unavailable') return { ok: false, message: '这篇文章当前没有可发布的内容' }
    if (!conf.canConfirm) {
      const reasons = failingConfirmBlockers(conf.blockers).map((key) => CONFIRM_BLOCKER_LABELS[key])
      return { ok: false, message: reasons.join(' ') || '发布条件未满足' }
    }

    const res = await fetch('/api/mobile/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'confirm', articleId, path: conf.path, expectedVersion: conf.exactVersion }),
    })
    const data = (await res.json().catch(() => ({}))) as MobileConfirmResult & { message?: string; error?: string }
    if (!res.ok) return { ok: false, message: data.message || data.error || '发布失败' }
    switch (data.outcome) {
      case 'delivered':
      case 'replayed':
      case 'already-published':
        return { ok: true, publicUrl: data.publicUrl }
      case 'not-found':
        return { ok: false, message: '文章不存在' }
      default:
        return { ok: false, message: data.reason || '发布失败' }
    }
  } catch {
    return { ok: false, message: '网络错误，请重试' }
  }
}
