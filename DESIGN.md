---
name: Blogman
description: A private press for one author — warm paper, serif headlines, restrained terracotta.
colors:
  parchment: "#f5f4ed"
  ivory: "#faf9f5"
  warm-sand: "#e8e6dc"
  border-cream: "#f0eee6"
  near-black: "#141413"
  olive-gray: "#5e5d59"
  stone-gray: "#706f68"
  terracotta: "#b15230"
  terracotta-deep: "#a14b2c"
  ivory-ink: "#faf9f5"
  status-success: "#057447"
  status-warning: "#955506"
  status-danger: "#c51d3a"
  status-info: "#026aa0"
  focus-blue: "#3898ec"
typography:
  display:
    fontFamily: "Georgia, \"Noto Serif SC\", serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "Geist, system-ui, \"PingFang SC\", sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  prose:
    fontFamily: "var(--body-font), Geist, system-ui, sans-serif"
    fontSize: "1.06rem"
    fontWeight: 400
    lineHeight: 1.9
  label:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
  mono:
    fontFamily: "Geist Mono, \"JetBrains Mono\", ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.terracotta}"
    textColor: "{colors.ivory-ink}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.near-black}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-danger:
    backgroundColor: "{colors.status-danger}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  field:
    backgroundColor: "{colors.parchment}"
    textColor: "{colors.near-black}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  card:
    backgroundColor: "{colors.ivory}"
    rounded: "{rounded.xl}"
    padding: "20px"
  dialog:
    backgroundColor: "{colors.ivory}"
    rounded: "{rounded.xl}"
---

# Design System: Blogman

## Overview

**Creative North Star: The Private Press.** Blogman is a small press run by one author: they write it, set it and print it. Public pages read like a well-made periodical: warm paper, serif headlines, generous line height, one restrained terracotta accent. The tools behind it (editor, admin workbench, publish confirm page) feel like the press room, practical and exact, with nothing decorative.

The system is token-driven. `app/globals.css` is the source of truth: every colour on the page is a CSS custom property, and each of the six public themes in `lib/themes.ts` (`default`, `refined`, `porcelain`, `mist`, `editorial`, `terminal`) supplies a full set. The values in the frontmatter are the `default` theme. The admin workbench (`data-theme-scope="workbench"` in `app/admin/(protected)/layout.tsx`) is always this light parchment palette, whatever the public theme is. `/editor` and `/admin/login` follow the public theme.

Anti-references: SaaS dashboards (gradient cards, metric tiles), and the generic "AI blog" look (neon, glass, glowing gradients).

## Colors

### Primary
- **Terracotta** (`--editor-accent`, `#b15230`): primary buttons, links, the active state, the caret. It is the only chromatic colour in the light world, so keep it rare. Text on a terracotta fill always uses `--editor-accent-ink`, never `text-white`.
- **Terracotta Deep** (`--editor-accent-strong`, `#a14b2c`): pressed and emphasis states.

### Neutral
- **Parchment** (`--background`, `#f5f4ed`): the page, and the well inside fields.
- **Ivory** (`--editor-panel`, `#faf9f5`): cards, dialogs, floating menus.
- **Warm Sand** (`--editor-soft`, `#e8e6dc`): hover fills, chip and segmented-control tracks.
- **Border Cream** (`--editor-line`, `#f0eee6`): hairlines and borders.
- **Near Black** (`--editor-ink`, `#141413`): primary text.
- **Olive Gray** (`--editor-muted`, `#5e5d59`): secondary text.
- **Stone Gray** (`--stone-gray`, `#706f68`): tertiary text and metadata.

### Status
`--status-success`, `--status-warning`, `--status-danger` and `--status-info`, plus `--status-on` for text on a solid status fill. They are registered as Tailwind colours: `text-danger`, `bg-success/10`, `border-warning/30`, `bg-danger text-on-status`.

### Named Rules
- **Warm light, cool dark.** Light themes keep every neutral warm-toned. The dark variants of `default`, `refined`, `porcelain` and `mist` (via `prefers-color-scheme`) deliberately use cool blue-gray neutrals with a warm accent; `terminal` is cool by design.
- **The AA floor.** In every theme block, ink, muted, stone, accent, link and the four status tokens reach at least 4.5:1 against both `--background` and `--editor-panel`. `tests/components/theme-contrast.test.ts` recomputes this from `globals.css` and fails the build otherwise. (`#c96442` remains the reference terracotta; the shipped UI accent `#b15230` is its AA-adjusted form.)
- **Tokens only.** Never use the Tailwind palette (`emerald-*`, `rose-*`, `amber-*` …) or `bg-white` in components: neither follows the theme. The same test enforces this.

## Typography

**Display Font:** Georgia / Noto Serif SC (serif). **Body Font:** Geist with system CJK fallbacks. **Label/Mono Font:** Geist Mono; JetBrains Mono in the `editorial` and `terminal` themes.

The serif carries content headlines; sans carries UI. The site owner sets the article body font in 设置 › 外观 (`--body-font`: 系统默认, 楷体（霞鹜文楷）, 衬线体, 黑体) in `lib/appearance.ts`. Fonts are self-hosted under `public/fonts/` because many readers cannot reach Google Fonts.

### Hierarchy
- **Display** (700, 1.875–2.25rem, 1.25): article titles and page headings (`.article-display-title`).
- **Headline** (600, 1.25–1.5rem, 1.3): post titles in lists, section headings.
- **Body** (400, 1rem, 1.6): UI copy.
- **Prose** (400, 1.06rem, 1.9): article and editor body (`.novel-prose`, `.rich-content`); measure stays within `max-w-3xl`.
- **Label** (500, 0.875rem): buttons, field labels. Metadata uses 0.75rem in Stone Gray.

### Named Rules
- **No eyebrow above a heading.** The heading carries its own weight.
- **Tabular numerals** for dates, counts and versions.

## Layout

- Public reading column: `max-w-3xl`, centred, `px-4 sm:px-6`, with vertical rhythm `py-10 sm:py-14` (themes adjust via `.page-main`). Admin workbench: `max-w-6xl`.
- Mobile is a first-class authoring surface: the admin has a bottom navigation (`MobileAdminNav`); the editor has a dedicated mobile client.
- Lists are separated by hairlines (`divide-y`, `border-t`), not by boxed cards.

## Elevation & Depth

Depth comes from surface steps (Parchment page → Ivory panel → Parchment field well) and hairline borders, not from shadows. Shadows are reserved for things that float: dialogs (`0 24px 64px rgba(0,0,0,0.22)`), menus and popovers (soft, ~12–20px blur). Every modal is a native `<dialog>` in the top layer (`components/Dialog.tsx`), so no z-index ladder exists. Toasts are a manual popover that stays above an open dialog.

## Shapes

- 8px (`rounded-lg`): buttons and fields.
- 12–16px (`rounded-xl` / `rounded-2xl`): cards, settings sections, dialogs.
- Full: pills, chips and status badges only.
- Focus: a 2px Focus Blue (`#3898ec`) outline via the global `:focus-visible` rule. This is the only cool colour in the light world.

## Components

### Buttons
`components/ui/Button.tsx`: `variant` primary / secondary / ghost / danger, `size` sm / md / lg, `type="button"` by default. Use `buttonClass()` for links that act as buttons. `className` is for layout only (width, margin, flex). One-off controls (the editor's split publish button, toolbar icons, option cards) may keep their own classes.

### Inputs / Fields
`components/ui/Field.tsx`: `Input`, `Textarea` and `Select` share `FIELD_CLASS`: a Parchment well, hairline border, accent border on focus, Stone Gray placeholder. Every label is tied to its control (`htmlFor` + `useId`).

### Cards / Containers
`SettingsSection` and admin panels: Ivory, hairline border, 16px radius, 20–24px padding. Never nest cards.

### Dialogs
Use `Dialog`, `DialogHeader` and `DialogTitle` for every modal; `Modal` for confirmations (destructive confirmations focus 取消 first). Forced choices such as `SaveConflictDialog` set `dismissible={false}`.

### Status badges
Pills tinted from the status tokens (`bg-success/10 text-success border-success/30`).

### Navigation
Public: `SiteHeader` (theme-specific variants) and `SiteFooter`. Admin: a sticky Ivory header with 今天 / 文章 / 分类 / 设置 and a primary 写文章 action.

## Do's and Don'ts

### Do:
- **Do** take every colour from a token, so all six themes and dark mode follow.
- **Do** keep terracotta for the one primary action and links on a screen.
- **Do** route publishing through the confirm page; a save never claims 已发布.
- **Do** write copy in the author's language: actions name what they do, errors name the problem and the next step.

### Don't:
- **Don't** use `text-white` on accent fills, the Tailwind palette, or `bg-white`.
- **Don't** hand-roll `fixed inset-0` overlays; use `Dialog`.
- **Don't** load fonts or assets from Google or other hosts that readers in mainland China cannot reach.
- **Don't** add gradient text, glassmorphism, or a coloured bar down one side of a rounded box.
- **Don't** put an eyebrow or kicker above a heading.
