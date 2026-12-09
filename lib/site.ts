import { normalizeTheme, type Theme } from '@/lib/appearance'
import { getPublicCategories } from '@/lib/db'
import { getPublicSettingForRequest } from '@/lib/public-request-data'
import { rethrowIfDatabaseMigrationRequired } from '@/lib/database-errors'

export interface SiteNavLink {
  label: string
  url: string
  openInNewTab: boolean
}

export interface SiteCategoryLink {
  name: string
  slug: string
  postCount?: number
}

export async function getSiteHeaderData(db: D1Database): Promise<{
  navLinks: SiteNavLink[]
  categories: SiteCategoryLink[]
  defaultTheme: Theme
}> {
  let navLinks: SiteNavLink[] = []
  let categories: SiteCategoryLink[] = []
  let defaultTheme: Theme = 'default'

  try {
    const [navJson, categoryRows, themeValue] = await Promise.all([
      getPublicSettingForRequest(db, 'nav_links'),
      getPublicCategories(db),
      getPublicSettingForRequest(db, 'default_theme'),
    ])

    if (navJson) {
      try {
        const parsed = JSON.parse(navJson)
        if (Array.isArray(parsed)) {
          navLinks = parsed
        }
      } catch {}
    }

    categories = categoryRows
      .filter((category) => category.slug && category.name && category.name !== '未分类')
      .map((category) => ({
        name: category.name,
        slug: category.slug,
        postCount: category.post_count,
      }))

    defaultTheme = normalizeTheme(themeValue)
  } catch (error) {
    rethrowIfDatabaseMigrationRequired(error)
    // Keep graceful fallback behavior for public pages
  }

  return { navLinks, categories, defaultTheme }
}
