/**
 * Background jobs only maintain the related-content index now; the AI
 * suggestion job was retired with the publish-suggestion surface.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { consumeBackgroundJobBatch, runBackgroundJob } from '@/lib/background-jobs'

const mocks = vi.hoisted(() => ({
  syncPostToRelatedIndex: vi.fn(async () => 'skipped' as const),
  deletePostFromRelatedIndex: vi.fn(async () => undefined),
}))

vi.mock('@/lib/related-content', () => ({
  syncPostToRelatedIndex: mocks.syncPostToRelatedIndex,
  deletePostFromRelatedIndex: mocks.deletePostFromRelatedIndex,
}))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('lib/background-jobs', () => {
  it('dispatches related-index sync and delete jobs', async () => {
    await runBackgroundJob({}, { type: 'sync-post-related-index', postId: 7 })
    await runBackgroundJob({}, { type: 'delete-post-related-index', postId: 8 })
    expect(mocks.syncPostToRelatedIndex).toHaveBeenCalledWith({}, 7)
    expect(mocks.deletePostFromRelatedIndex).toHaveBeenCalledWith({}, 8)
  })

  it('acks a leftover retired job type from the queue without doing anything', async () => {
    const ack = vi.fn()
    const retry = vi.fn()
    const legacy = { type: 'process-post-ai', postId: 1 } as unknown as Parameters<typeof runBackgroundJob>[1]
    await consumeBackgroundJobBatch({ messages: [{ body: legacy, ack, retry }] }, {})
    expect(ack).toHaveBeenCalledOnce()
    expect(retry).not.toHaveBeenCalled()
    expect(mocks.syncPostToRelatedIndex).not.toHaveBeenCalled()
  })
})
