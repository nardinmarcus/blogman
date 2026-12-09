/**
 * Model-based race test for the settings save coordinator
 * (7cc4401 coordinate page-owned saves, 8540f1c recheck authority after callbacks).
 *
 * Under any interleaving of edits and persist completions:
 * - a key never has two writes in flight at once;
 * - when every write succeeds, the stored value and acknowledged value
 *   converge to the last edited draft (last write wins).
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { createSettingsSaveCoordinator, type SettingsKey, type SettingsValues } from '@/lib/settings-save-coordinator'

const keys: SettingsKey[] = ['nav_links', 'custom_js', 'default_theme', 'body_font']
const initial: SettingsValues = { nav_links: '[]', custom_js: '', default_theme: 'default', body_font: 'serif' }

const edit = fc.record({
  key: fc.constantFrom(...keys),
  value: fc.constantFrom('a', 'b', 'c', '[]', 'default', 'serif'),
  // How many queued persist completions to release after this edit.
  release: fc.nat(2),
})

describe('settings save coordinator', () => {
  it('serialises writes per key and converges to the last draft when writes succeed', async () => {
    await fc.assert(fc.asyncProperty(fc.scheduler(), fc.array(edit, { minLength: 1, maxLength: 12 }), async (s, edits) => {
      const stored: SettingsValues = { ...initial }
      const inFlight = new Map<SettingsKey, number>()
      let maxConcurrent = 0
      const persist = s.scheduleFunction(async function persist(key: SettingsKey, value: string) {
        stored[key] = value
      })
      const coordinator = createSettingsSaveCoordinator(initial, async (key, value) => {
        inFlight.set(key, (inFlight.get(key) ?? 0) + 1)
        maxConcurrent = Math.max(maxConcurrent, inFlight.get(key)!)
        try {
          await persist(key, value)
        } finally {
          inFlight.set(key, inFlight.get(key)! - 1)
        }
      }, () => {})
      coordinator.activate()

      // Interleave edits with completions chosen by the scheduler.
      for (const { key, value, release } of edits) {
        coordinator.edit(key, value)
        const ready = Math.min(release, s.count())
        if (ready > 0) await s.waitNext(ready)
      }
      await s.waitIdle()

      expect(maxConcurrent).toBeLessThanOrEqual(1)
      const snapshot = coordinator.getSnapshot()
      for (const key of keys) {
        expect(snapshot[key].busy).toBe(false)
        expect(snapshot[key].acknowledged).toBe(snapshot[key].draft)
        expect(stored[key]).toBe(snapshot[key].draft)
      }
    }), { numRuns: 300 })
  })
})
