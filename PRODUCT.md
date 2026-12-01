# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally:

- **The site owner of Namoo Blog** (blog.namooca.com), who writes, edits and publishes daily from desktop and phone. This is the live production deployment and the main proving ground.
- **Self-hosting personal authors** who deploy their own copy with the Deploy to Cloudflare button and run it without operations work.

Readers of each blog read mostly in Chinese, with overseas and English-speaking readers as well.

## Product Purpose

An open-source, self-hosted writing and publishing platform rather than a static template: a WYSIWYG editor (desktop, mobile and inline on the article page), optional AI writing help and image generation, a site theme system, and fine-grained visibility per article (public, draft, password, link-only). Success means an author can write, revise and publish safely from any device, and readers get a fast, legible reading page in their language.

## Positioning

A complete writing platform that a single author owns end to end: the site, the data and the publishing history live in the author's own Cloudflare account. Every article state change is an immutable version (CONTEXT.md), so edits, revisions and publications can be traced and recovered.

## Operating Context

- Authoring: `/editor` (desktop and mobile editors), inline editing on the article page, and the admin workbench (`/admin`: 今天, 文章, 分类, 设置).
- Publishing: saves never put an article live; first publication and every pending revision go through the publish confirm page (`/admin/publish/[articleId]`, CONTEXT.md "Publication Intent").
- External writers via API tokens: the Chrome clipper, the Obsidian publisher and the Claude publishing skill (`ecosystem/`).
- Readers arrive on the public home, category, search and article pages, often on phones.

## Capabilities and Constraints

- Runs on Next.js 16 with OpenNext on Cloudflare Workers, D1 and R2 (README). Database changes go through the fail-closed migration ledger (`db/MIGRATIONS.md`).
- Six public themes (`lib/themes.ts`); the admin workbench is always the light parchment theme (DESIGN.md §10).
- Readers in mainland China cannot rely on Google-hosted resources; fonts and assets are self-hosted.
- Canonical vocabulary and write rules live in CONTEXT.md and `docs/adr/`.
- Open decisions: #297 (migration test duration), #301 (soft 404 for missing article URLs).

## Brand Commitments

- **AI is an optional enhancement.** The blog is fully usable with no AI configured, and AI never makes decisions for the author: it suggests text, metadata and images that the author accepts or discards.
- **Article addresses stay valid forever.** A changed slug keeps its old address as a permanent single-hop redirect (ADR 0009); no change may create dead links.
- Name: Blogman (the open-source project); Namoo / Namoo Blog (the owner's site). Chinese is the primary interface language.

## Evidence on Hand

- Screenshots: `docs/screenshots/` (editor, home themes, Ask AI, publish states).
- The live site blog.namooca.com.
- No testimonials, user counts or benchmarks exist; do not invent them.

## Product Principles

1. Publishing is deliberate: show exactly what goes live before it does.
2. Nothing the author wrote is lost: versioned saves, conflict prompts instead of silent merges, recoverable revisions.
3. Reading comes first on public pages; tools stay out of the reader's way.
4. Optional means optional: every enhancement (AI, queues, vector search) degrades cleanly when absent.
5. One owner, any device: the phone is a first-class authoring surface.

## Accessibility & Inclusion

WCAG 2.1 AA contrast for text in every theme, enforced by `tests/components/theme-contrast.test.ts`; every modal is a native dialog with focus management (`components/Dialog.tsx`).
