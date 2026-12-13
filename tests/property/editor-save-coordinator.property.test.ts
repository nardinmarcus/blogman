/**
 * Model-based race test for the editor save coordinator (#27, 429c572).
 *
 * One editor, one model server with the kernel's protocol (expected version,
 * replay by operation id, create idempotent by creation id). Under any
 * interleaving of typing, saves, publish actions and response arrival:
 * - "saved" is only ever shown while the editor matches what the server holds;
 * - the editor never conflicts with itself and never creates a second article;
 * - once everything settles, the server holds the editor's content and the
 *   device keeps no unconfirmed draft.
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  contentKey,
  EditorSaveCoordinator,
  type CommandResult,
  type CoordinatorState,
  type EditorSnapshot,
  type EditorSnapshotContent,
  type LocalDraftRecord,
} from '@/lib/editor-save-coordinator'

const step = fc.oneof(
  { weight: 4, arbitrary: fc.record({ kind: fc.constant('type' as const), title: fc.constantFrom('a', 'b', 'c', 'd') }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant('save' as const) }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('publish' as const), status: fc.constantFrom('draft' as const, 'published' as const) }) },
  { weight: 4, arbitrary: fc.record({ kind: fc.constant('respond' as const), count: fc.integer({ min: 1, max: 2 }) }) },
)

/** One editor wired to a model server; `respond` decides when each request is answered. */
function createEditor(existingArticle: boolean, respond: () => Promise<void>) {
  const content: EditorSnapshotContent = { slug: 's', title: 'a', html: '<p>x</p>', content: 'x', description: '', category: '', tags: [], coverImage: '' }
  const articles = new Map<number, { version: number; snapshot: EditorSnapshot; operations: Map<string, number> }>()
  const creations = new Map<string, number>()
  const facts = { conflicts: 0 }
  if (existingArticle) articles.set(1, { version: 1, snapshot: { ...content, status: 'draft', password: null, isHidden: 0, publishedAt: null }, operations: new Map() })
  const ok = (outcome: 'applied' | 'created' | 'replayed' | 'existing', articleId: number, version: number, operationId: string): CommandResult =>
    ({ outcome, articleId, postRef: articleId, version, operationId, existing: outcome === 'existing', slug: articles.get(articleId)!.snapshot.slug })
  const versioned = (articleId: number, expectedVersion: number, operationId: string, apply: (snapshot: EditorSnapshot) => EditorSnapshot): CommandResult => {
    const article = articles.get(articleId)!
    const replay = article.operations.get(operationId)
    if (replay !== undefined) return ok('replayed', articleId, replay, operationId)
    if (expectedVersion !== article.version) {
      facts.conflicts += 1
      return { outcome: 'conflict', articleId, postRef: articleId, expectedVersion, serverVersion: article.version, facts: {} }
    }
    article.version += 1
    article.snapshot = apply(article.snapshot)
    article.operations.set(operationId, article.version)
    return ok('applied', articleId, article.version, operationId)
  }

  const states: CoordinatorState[] = []
  const drafts = new Map<string, LocalDraftRecord>()
  let operationCounter = 0
  const serverHoldsEditorContent = () =>
    [...articles.values()].some((article) => contentKey(article.snapshot) === contentKey(content))
  const coordinator = new EditorSaveCoordinator({
    articleId: existingArticle ? 1 : null,
    version: existingArticle ? 1 : null,
    creationId: 'creation',
    getContent: () => ({ ...content }),
    transport: {
      async create({ creationId, snapshot }) {
        await respond()
        const known = creations.get(creationId)
        if (known !== undefined) return ok('existing', known, articles.get(known)!.version, creationId)
        const articleId = articles.size + 1
        articles.set(articleId, { version: 1, snapshot, operations: new Map() })
        creations.set(creationId, articleId)
        return ok('created', articleId, 1, creationId)
      },
      async save({ articleId, expectedVersion, operationId, snapshot }) {
        await respond()
        return versioned(articleId, expectedVersion, operationId, () => snapshot)
      },
      async publishTemp({ articleId, expectedVersion, operationId, status }) {
        await respond()
        return versioned(articleId, expectedVersion, operationId, (snapshot) => ({ ...snapshot, status }))
      },
      async getServerSnapshot() { return { articleId: null, version: null, snapshot: null } },
    },
    draftStore: {
      load: (key) => drafts.get(key) ?? null,
      save: (key, record) => { drafts.set(key, record) },
      remove: (key) => { drafts.delete(key) },
    },
    onStateChange: (state) => {
      states.push(state)
      if (state.status === 'saved') expect(serverHoldsEditorContent()).toBe(true)
    },
    debounceMs: 2 ** 30, // the debounce firing is modelled by an explicit flush
    newOperationId: () => `op-${operationCounter += 1}`,
  })
  if (existingArticle) coordinator.setInitialConfirmed()

  return {
    coordinator,
    type(title: string) {
      content.title = title
      coordinator.schedule()
    },
    expectSettled() {
      expect(facts.conflicts).toBe(0)
      expect(articles.size).toBe(1)
      const final = states.at(-1)!
      expect(final.status).toBe('saved')
      expect(serverHoldsEditorContent()).toBe(true)
      expect(final.version).toBe([...articles.values()][0].version)
      expect([...drafts.keys()]).toEqual([])
    },
  }
}

describe('editor save coordinator', () => {
  it('never shows "saved" for content the server does not hold, and converges to the last input', async () => {
    await fc.assert(fc.asyncProperty(fc.scheduler(), fc.boolean(), fc.array(step, { minLength: 1, maxLength: 14 }), async (s, existingArticle, steps) => {
      const editor = createEditor(existingArticle, s.scheduleFunction(async function respond() {}))
      const running: Promise<unknown>[] = []
      for (const next of steps) {
        if (next.kind === 'type') {
          editor.type(next.title)
        } else if (next.kind === 'save') {
          running.push(editor.coordinator.flush())
        } else if (next.kind === 'publish') {
          running.push(editor.coordinator.saveAndPublish({ status: next.status }))
        } else {
          const ready = Math.min(next.count, s.count())
          if (ready > 0) await s.waitNext(ready)
          // User input arrives as its own task, after the response has been fully handled.
          await new Promise((resolve) => setTimeout(resolve))
        }
      }
      // Let everything land, then one last save, as the debounce would do.
      running.push(editor.coordinator.flush())
      await s.waitFor(Promise.all(running))
      editor.coordinator.dispose()
      editor.expectSettled()
    }), { numRuns: 500 })
  })

  it('regression: a save requested right after one that had nothing to send used to be dropped', async () => {
    const editor = createEditor(true, async () => {})
    const first = editor.coordinator.flush()
    editor.type('b')
    await Promise.all([first, editor.coordinator.flush()])
    editor.expectSettled()
  })

  it('regression: an autosave firing during a status change used to conflict with it', async () => {
    const pending: Array<() => void> = []
    const editor = createEditor(true, () => new Promise<void>((resolve) => { pending.push(resolve) }))
    const publishing = editor.coordinator.saveAndPublish({ status: 'published' })
    await new Promise((resolve) => setTimeout(resolve))
    expect(pending).toHaveLength(1) // the status change is on the wire
    editor.type('b')
    const autosave = editor.coordinator.flush()
    while (pending.length > 0) {
      pending.shift()!()
      await new Promise((resolve) => setTimeout(resolve))
    }
    expect(await publishing).toMatchObject({ ok: true })
    await autosave
    editor.expectSettled()
  })
})
