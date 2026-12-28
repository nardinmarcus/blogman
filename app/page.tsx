import { getAppCloudflareEnv } from '@/lib/cloudflare'
import { DEFAULT_THEME, type Theme } from '@/lib/appearance'
import type { SiteCategoryLink, SiteNavLink } from '@/lib/site'
import { getSiteHeaderData } from '@/lib/site'
import { HomeClient } from '@/components/HomeClient'
import { listPublicArticles, countPublicArticles } from '@/lib/public-read'
import { getSiteUrl } from '@/lib/site-config'
import { rethrowIfDatabaseMigrationRequired } from '@/lib/database-errors'

const PAGE_SIZE = 25
const BASE_URL = getSiteUrl()

export const dynamicParams = true

export const metadata = {
  alternates: {
    canonical: BASE_URL,
  },
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const { page: pageStr } = await searchParams
  const currentPage = Math.max(1, parseInt(pageStr ?? '1', 10) || 1)

  let posts: Awaited<ReturnType<typeof listPublicArticles>> = []
  let totalCount = 0
  let navLinks: SiteNavLink[] = []
  let categories: SiteCategoryLink[] = []
  let defaultTheme: Theme = DEFAULT_THEME
  let loaded = false
  try {
    const env = await getAppCloudflareEnv()
    if (env?.DB) {
      // One wave: header data and the article list don't depend on each other.
      let headerData: Awaited<ReturnType<typeof getSiteHeaderData>>
      ;[headerData, posts, totalCount] = await Promise.all([
        getSiteHeaderData(env.DB),
        listPublicArticles(env.DB, { limit: PAGE_SIZE, offset: (currentPage - 1) * PAGE_SIZE }, 'card'),
        countPublicArticles(env.DB),
      ])
      loaded = true
      navLinks = headerData.navLinks
      categories = headerData.categories
      defaultTheme = headerData.defaultTheme
    }
  } catch (e) {
    rethrowIfDatabaseMigrationRequired(e)
    console.error('Homepage: failed to fetch posts', e)
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))
  const categorySlugMap: Record<string, string> = Object.fromEntries(
    categories.map((cat) => [cat.name, cat.slug])
  )

  return (
    <>
      <script
        data-public-page={loaded ? "home" : undefined}
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'Namoo Blog',
            url: BASE_URL,
            description: '记录思考，分享所学。',
            potentialAction: {
              '@type': 'SearchAction',
              target: { '@type': 'EntryPoint', urlTemplate: `${BASE_URL}/search?q={search_term_string}` },
              'query-input': 'required name=search_term_string',
            },
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'Namoo Blog',
            url: BASE_URL,
            logo: { '@type': 'ImageObject', url: `${BASE_URL}/icon-512.png` },
          }),
        }}
      />
      <HomeClient
        initialTheme={defaultTheme}
        posts={posts}
        categories={categories}
        navLinks={navLinks}
        currentPage={currentPage}
        totalPages={totalPages}
        categorySlugMap={categorySlugMap}
      />
    </>
  )
}
