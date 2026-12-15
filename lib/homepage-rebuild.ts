/**
 * Ask the personal homepage to rebuild right after a post goes live.
 *
 * The homepage builds its article list from this blog's RSS and redeploys on
 * a schedule. Its deploy workflow also listens for a GitHub
 * `repository_dispatch` event of type `blog-published`; sending that event
 * after a publish makes the new post show up there without waiting for the
 * next scheduled rebuild.
 *
 * Off unless the `HOMEPAGE_DISPATCH_TOKEN` secret is set (a GitHub token
 * allowed to dispatch to the homepage repo). `HOMEPAGE_DISPATCH_REPO`
 * overrides the target repo. Best-effort: a failure is logged and never
 * affects the publish, whose fact is already committed.
 */

export const HOMEPAGE_REBUILD_EVENT = 'blog-published'
export const DEFAULT_HOMEPAGE_REPO = 'nardinmarcus/homepage'

export interface HomepageRebuildEnv {
  HOMEPAGE_DISPATCH_TOKEN?: string
  HOMEPAGE_DISPATCH_REPO?: string
}

type WaitUntilCtx = { waitUntil?: (promise: Promise<unknown>) => void } | undefined

export type HomepageRebuildOutcome = 'sent' | 'skipped' | 'failed'

const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/

/** Send one `blog-published` dispatch to the homepage repo. Never throws. */
export async function sendHomepageRebuild(
  env: HomepageRebuildEnv | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<HomepageRebuildOutcome> {
  const token = env?.HOMEPAGE_DISPATCH_TOKEN?.trim()
  if (!token) return 'skipped'
  const repo = env?.HOMEPAGE_DISPATCH_REPO?.trim() || DEFAULT_HOMEPAGE_REPO
  if (!REPO_PATTERN.test(repo)) {
    console.warn('homepage rebuild: HOMEPAGE_DISPATCH_REPO is not owner/name, skipped')
    return 'skipped'
  }

  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/dispatches`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'blogman-homepage-rebuild',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ event_type: HOMEPAGE_REBUILD_EVENT }),
    })
    if (res.status === 204 || res.ok) return 'sent'
    console.warn(`homepage rebuild: GitHub answered ${res.status}`)
    return 'failed'
  } catch (error) {
    console.warn('homepage rebuild: request failed', error instanceof Error ? error.message : String(error))
    return 'failed'
  }
}

/**
 * Publish hook: run the dispatch in the background when the Worker context
 * allows it (so the publish response isn't held up), otherwise inline.
 */
export async function triggerHomepageRebuild(
  env: HomepageRebuildEnv | undefined,
  ctx?: WaitUntilCtx,
): Promise<void> {
  if (!env?.HOMEPAGE_DISPATCH_TOKEN?.trim()) return
  const pending = sendHomepageRebuild(env)
  if (ctx?.waitUntil) {
    ctx.waitUntil(pending)
    return
  }
  await pending
}
