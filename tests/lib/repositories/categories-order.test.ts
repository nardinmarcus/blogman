import { afterEach, describe, expect, it } from 'vitest'
import {
  applyLedger,
  cleanupStates,
  createState,
  openD1,
  query,
} from '@/tests/helpers/article-identity-state'
import {
  createCategory,
  deleteCategory,
  getCategories,
  reorderCategories,
  updateCategory,
} from '@/lib/repositories/categories'

describe('category ordering via site_settings', () => {
  afterEach(() => cleanupStates())

  it('orders by stored slug order and keeps it in sync on rename/delete', { timeout: 300_000 }, async () => {
    const state = createState()
    await applyLedger(state)
    const db = await openD1(state)

    // Ledger seeds arrive in name order with no order setting stored.
    const initial = await getCategories(db)
    expect(initial.map((c) => c.slug)).toEqual(['ai', 'ai-tools', 'uncategorized'])
    expect(await query(state, "SELECT value FROM site_settings WHERE key = 'category_order'")).toEqual([])

    await reorderCategories(db, ['uncategorized', 'ai', 'ai-tools'])
    expect((await getCategories(db)).map((c) => c.slug)).toEqual(['uncategorized', 'ai', 'ai-tools'])

    // New categories are not in the stored order: appended at the end.
    await createCategory(db, '新产品', 'new-products')
    expect((await getCategories(db)).map((c) => c.slug))
      .toEqual(['uncategorized', 'ai', 'ai-tools', 'new-products'])

    // Slug rename keeps the category's position in the stored order.
    await updateCategory(db, 'ai', 'AI', 'ai-renamed')
    expect((await getCategories(db)).map((c) => c.slug))
      .toEqual(['uncategorized', 'ai-renamed', 'ai-tools', 'new-products'])

    // Delete removes the slug from the stored order.
    await deleteCategory(db, 'uncategorized')
    expect((await getCategories(db)).map((c) => c.slug))
      .toEqual(['ai-renamed', 'ai-tools', 'new-products'])

    // Deleting the remaining ordered slugs empties the order; the empty
    // order is equivalent to unset, so the setting row is removed.
    await deleteCategory(db, 'ai-renamed')
    await deleteCategory(db, 'ai-tools')
    expect(await query(state, "SELECT value FROM site_settings WHERE key = 'category_order'")).toEqual([])
    expect((await getCategories(db)).map((c) => c.slug)).toEqual(['new-products'])
  })
})
