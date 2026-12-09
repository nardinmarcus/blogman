import { getAppCloudflareEnv } from '@/lib/cloudflare'
import { getSetting } from '@/lib/db'
import { detectRuntimeCapabilities } from '@/lib/runtime-capabilities'
import { rethrowIfDatabaseMigrationRequired } from '@/lib/database-errors'
import { SettingsManager } from './SettingsManager'
import { AdminPageHeader } from '@/components/AdminPageHeader'

export const metadata = { title: '站点设置' }

export default async function SettingsPage() {
  let navLinks = ''
  let customJs = ''
  let bodyFont = ''
  let defaultTheme = ''
  let runtimeCapabilities = detectRuntimeCapabilities()

  try {
    const env = await getAppCloudflareEnv()
    runtimeCapabilities = detectRuntimeCapabilities(env)
    const db = env?.DB
    if (db) {
      const values = await Promise.all(
        ['nav_links', 'custom_js', 'body_font', 'default_theme'].map((key) => getSetting(db, key)),
      )
      ;[navLinks, customJs, bodyFont, defaultTheme] = values.map((value) => value || '')
    }
  } catch (error) {
    rethrowIfDatabaseMigrationRequired(error)
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="设置"
        description={
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
            所有更改自动保存，可撤销
          </span>
        }
      />
      <SettingsManager
        initialNavLinks={navLinks}
        initialCustomJs={customJs}
        initialBodyFont={bodyFont}
        initialDefaultTheme={defaultTheme}
        initialRuntimeCapabilities={runtimeCapabilities}
      />
    </div>
  )
}
