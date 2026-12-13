/**
 * B8-01 — deep-link post-login restoration (issue #60).
 *
 * A deep link is just an identity carried in the URL (e.g. `/editor?edit=…`).
 * When an unauthenticated user opens one, the protected layout forwards them to
 * login with a `redirect_to` computed from the ORIGINAL path+query so the target
 * is restored after auth. `safeRedirectTarget` is the shared guard: it only ever
 * accepts a same-origin absolute path, preserving the deep-link query string, and
 * falls back to the post list when presented with an external / protocol-
 * relative / otherwise unsafe target. Pure and unit-testable.
 */

export const LOGIN_FALLBACK_TARGET = '/admin/posts'

const SAME_ORIGIN_PROBE = 'https://same-origin.invalid'

/**
 * Sanitize a redirect target for the post-login hop. Accepts only same-origin
 * absolute paths (so `/editor?edit=hello` is preserved) and rejects
 * external URLs, protocol-relative `//`, and backslash tricks.
 */
export function safeRedirectTarget(
  raw: string | null | undefined,
  fallback: string = LOGIN_FALLBACK_TARGET,
): string {
  if (!raw) return fallback
  if (!raw.startsWith('/')) return fallback
  if (raw.startsWith('//') || raw.startsWith('/\\')) return fallback
  // The URL parser drops tabs and newlines, so `/\t/host` also reads as `//host`.
  try {
    if (new URL(raw, SAME_ORIGIN_PROBE).origin !== SAME_ORIGIN_PROBE) return fallback
  } catch {
    return fallback
  }
  return raw
}
