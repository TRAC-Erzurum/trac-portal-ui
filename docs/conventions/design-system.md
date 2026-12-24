# Design system

Source of truth: the CSS tokens and shared classes in `src/style.css`. Components use tokens, not literal colors.

Run `yarn dev` and open `/design-system` to see every token, primitive and shared component with its variants, sizes and states, in both themes. The page exists only in development builds.

## Colors

- Use semantic token classes: `bg-background`, `text-foreground`, `bg-primary`, `text-primary-foreground`, `text-muted-foreground`, `border`, `bg-muted`, `text-destructive`.
- Never hardcode hex/oklch values in templates or `<style>`. Tokens are defined on `:root` and `.dark` in `src/style.css`.
- Primary (also `ring`): forest `#34472e` in light theme, LCD green `#b4c46c` in dark theme. The base palette is warm: paper in light, olive-black in dark.
- `components.json` names the base color `stone`; the actual tokens in `style.css` are authoritative.
- The landing page keeps its own fixed palette in both app themes.
- ECharts and Leaflet need literal color strings, not `var()`. Resolve tokens with `useTokenColor()` (`@/composables`) inside a `computed`: `tokenColor('chart-1', 0.2)` returns `rgba(...)` and follows the theme.
- Dark mode: token classes switch automatically. Do not write `dark:` color variants for them.
- Never rely on color alone to convey state (see `accessibility.md`).

### Palette

Hex values are the source of the tokens.

| Token | Light | Dark |
|---|---|---|
| `background` | `#f4eedf` | `#1b1e1a` |
| `foreground`, `card-foreground`, `popover-foreground`, `accent-foreground`, `secondary-foreground` | `#1d201c` | `#f1ebdc` |
| `card` | `#fbf8f0` | `#252824` |
| `popover` | `#fbf8f0` | `#2b2e2c` |
| `muted` | `#ebe4d0` | `#30342e` |
| `muted-foreground` | `#5c5e54` | `#aea894` |
| `secondary` | `#e2d9bd` | `#363a33` |
| `accent` | `#e8e0c8` | `#33372f` |
| `border` | `#d8ceb2` | `#3b3f38` |
| `input` | `#c4b996` | `#4b5046` |
| `primary`, `ring` | `#34472e` | `#b4c46c` |
| `primary-foreground` | `#f4eedf` | `#1d201c` |
| `destructive` | `#b0352a` | `#e07a66` |
| `destructive-strong` | `#8f2a21` | `#ec9988` |
| `destructive-solid` | `#b0352a` | `#b0352a` |
| `destructive-foreground` | `#f4eedf` | `#f4eedf` |
| `success` / `success-strong` | `#3f8a4f` / `#2b6237` | `#6fbf7d` / `#93d59e` |
| `warning` / `warning-strong` | `#c8901e` / `#7f550b` | `#e0b04a` / `#efc872` |
| `info` / `info-strong` | `#4d6f8f` / `#34506e` | `#8fb0cf` / `#adc6de` |
| `severity-high` / `severity-high-strong` | `#c4622d` / `#8a4019` | `#e08a55` / `#eda57a` |
| `chart-1` … `chart-5` | `#34472e`, `#9c8055`, `#4d6f8f`, `#c8901e`, `#b0352a` | `#b4c46c`, `#c9a877`, `#8fb0cf`, `#e0b04a`, `#e07a66` |
| `sidebar` | `#ece5d1` | `#212420` |
| `sidebar-foreground`, `sidebar-accent-foreground` | `#1d201c` | `#f1ebdc` |
| `sidebar-primary`, `sidebar-ring` | `#34472e` | `#b4c46c` |
| `sidebar-primary-foreground` | `#f4eedf` | `#1d201c` |
| `sidebar-accent` | `#e0d6b8` | `#30342e` |
| `sidebar-border` | `#d8ceb2` | `#3b3f38` |
| `glass` / `glass-border` / `glass-highlight` | `#fbf8f099` / `#fbf8f0bf` / `#ffffffd9` | `#2b2e2c8c` / `#ffffff21` / `#ffffff26` |
| `key-edge` (bottom edge of primary buttons) | `#1d201c` | `#6c7836` |
| `outline-edge` (outline button and chip border) | `#1d201c` | `#8b8676` |
| `outline-shadow` | `#1d201c55` | `#00000080` |
| `secondary-edge` | `#b9ad87` | `#121411` |
| `destructive-edge` | `#6e1f18` | `#5e1a14` |

Contrast (WCAG): `foreground` on `background` 14.2:1 in both themes; `muted-foreground` on `background` at least 5.7:1; `primary-foreground` on `primary` at least 8.6:1; `destructive-foreground` on `destructive-solid` 5.35:1; every `-strong` token on its own `/20` tint over `card` at least 4.99:1.

### Status tokens

| Token | Use for | Not |
|---|---|---|
| `success` / `success-strong` | done, active, confirmed | `green-*`, `emerald-*` |
| `warning` / `warning-strong` | needs attention, waiting | `amber-*`, `yellow-*` |
| `info` / `info-strong` | neutral status, scheduled | `blue-*`, `sky-*` |
| `severity-high` / `severity-high-strong` | the step between warning and danger | `orange-*` |
| `destructive` / `destructive-strong` | error, critical, delete | `red-*`, `rose-*` |

- The base token (`-500` shades) is for fills: `bg-success` dots, `bg-success/10` or `/15` tints, `border-success/30`.
- The `-strong` token (`-600` to `-800` shades in light, `-200` to `-400` in dark) is for text and icons: `text-success-strong`. Do not use the base token for text. Two exceptions: `text-destructive` for form errors, required marks and delete actions on the plain page background, and large decorative icons with `aria-hidden`.
- `-strong` text is at least 4.5:1 on its own tint up to `/20`, on `background` and `card`, in both themes. Do not put it on a stronger tint.
- `destructive-solid` is the fill of the `destructive-solid` button only, with `destructive-foreground` text. It is the same red in both themes, so the text is 5.35:1 in both. Do not use it elsewhere.
- For grays use `muted`, `muted-foreground`, `accent` or `border`, not `zinc-*` or `slate-*`. For hues with no status meaning use `primary` or `chart-1` to `chart-5`.
- Communication channel types reuse status tokens as category colors: repeater `info`, EchoLink `success`, APRS `severity-high` (`commChannelOptions.ts`).

### Tones

A tone is the color choice of a status component: `neutral`, `primary`, `info`, `success`, `warning`, `high`, `danger` (`src/lib/tone.ts`). Domain statuses map to tones in one place, `src/lib/status-tones.ts`. Add new statuses there, not in the component. For markup that is not a `StatusBadge` or `AlertBanner`, use `TONE_DOT_CLASS`, `TONE_TEXT_CLASS`, `TONE_BADGE_CLASS`, `TONE_ALERT_CLASS` or `TONE_RING_CLASS` (selected option).

Each tone has one meaning:

| Tone | Meaning |
|---|---|
| `success` | live or positive: active, open, confirmed, delivered |
| `warning` | waiting for someone: pending, grace, paused |
| `danger` | failed, rejected, refuted |
| `neutral` | finished, cancelled, inactive |
| `info` | scheduled, upcoming |
| `primary` | the user's own relationship: branch member, headquarters |
| `high` | only in the severity scale |

The maps: `NET_STATUS_TONE`, `NET_SCHEDULER_STATUS_TONE`, `MEMBERSHIP_STATUS_TONE`, `CONTEST_PERIOD_STATUS_TONE`, `LOGBOOK_ENTRY_STATUS_TONE`, `PUBLICATION_STATUS_TONE`, `FEEDBACK_GITHUB_STATUS_TONE`, `OBSERVATION_STATUS_TONE`, and `roleTone()` (`ROLE_TONE`). Ordered scales keep their scale mapping: `OBSERVATION_SEVERITY_TONE` and `OBSERVATION_CONFIDENCE_TONE`.

Badge usage:
- Roles are `neutral`. Badges for `super_admin`, `president` and `admin` show a `ShieldCheck` icon before the label (`roleShowsShield()`).
- Call signs are not badges. They are text with `font-mono font-medium`.
- Free-form labels (expertise areas, enum values, name template variables) are `neutral` `StatusBadge`s. A removable one holds an `IconButton` (`size="icon-xs"`) after the label. No hand-built pill.
- `tone="primary"` is used only for branch membership and headquarters.

### Lint rule and exceptions

`better-tailwindcss/no-restricted-classes` is an error for raw palette classes and `text-[10px]` / `text-[11px]`. The message names the replacement.

Classes that disable the rule, each with an inline `eslint-disable` comment and its reason:
- Medal colors (gold, silver, bronze) in `CommunityModule.vue`: no token keeps the three apart.

Literal colors that are allowed. They are CSS or hex values, so the rule does not report them:
- The landing page's own fixed palette: `src/components/landing/landing.css`. It ignores the light/dark theme, and its `--lp-*` variables are used only under `.lp-root`.
- The auth pages' field map: the contour and sand colors in the `<style>` block of `src/components/layout/AuthBackground.vue` (root issue #195, D192). The drawing is decorative and sits behind an opaque card.
- Report and certificate output (`src/lib/reportExportStyles.ts`, `ExportReportTemplate.vue`, the export code in `NetDetailPage.vue` and `ShareReportPage.vue`, certificate templates, editor frames and previews): the exported file must look the same in every theme.
- Map overlay panel shadows in the `<style>` blocks of `DisasterObservationsMap.vue` and `DashboardGeographyMap.vue` (`rgb(0 0 0 / 0.1)`). Map layer, marker and choropleth colors come from tokens (`useTokenColor`).
- Inventory status colors: chosen by the user and stored in the API; `#6b7280` is the default.
- The shadow utilities in `src/style.css` (see Shape and depth): the only literal colors there outside the token blocks.
- `black` and `white` on photo and dialog overlays (`bg-black/80`, `text-white`): the backdrop is dark in both themes.

For a new exception, use one inline `eslint-disable-next-line` with the reason, and add it to this list. Do not turn the rule off for a file or folder.

The rule sees `class` attributes and bindings (strings, arrays, objects, templates), `*-class` props, `cn()`/`cva()`/`clsx()`, strings and objects in variables, and values returned from arrow functions and `computed`. It does **not** see values returned from a `function` declaration, later assignments to a variable, or CSS (`@apply`, `<style>`). Check those by hand, or use an object map instead of a `switch`.

## Typography

- Three families, self-hosted in `src/assets/fonts/` (with their OFL license files), declared with `@font-face` in `src/style.css` and shared by the app and the landing page. Do not load other font families or fonts from a CDN.

| Role | Family | Weights | Class |
|---|---|---|---|
| Body, inputs, tables, badges | IBM Plex Sans | 400, 500, 600, 700 | `font-sans` (default) |
| Headings `h1`–`h3`, buttons, tabs, filter chips, section labels | Barlow Semi Condensed | 500, 600, 700 | `font-heading` |
| Call signs, frequencies, locators, counts in tabs and chips | IBM Plex Mono | 500, 600 | `font-mono` |

- `h1`–`h3` get `font-heading` in the base layer; do not add the class to them. There is no 300 weight: `font-light` renders as 400.
- The report export (`src/lib/reportExportStyles.ts`) uses IBM Plex Sans and Barlow Semi Condensed.
- Page title: the `<h1>` in the `AppLayout` header, `text-lg font-bold truncate lg:text-3xl`, visible at every width. It comes from the `title` prop, else `t(route.meta.titleKey)`; the `#title` slot replaces its content. Titles are never uppercased. Every rendered page has exactly one `<h1>`: content adds no second one (a record name repeated in the content is a `<p>`), and `AuthLayout`'s brand title is a `<p>`.
- Section headings use `SectionHeader`, never a hand-written `<h2>`/`<h3>`. Pick the level with `as` (`h2`/`h3`/`h4`) and the look with `size`:
  - `size="md"` (default): a section of a page. `text-base font-semibold text-foreground`, icon `size-4`.
  - `size="sm"`: a sub-heading inside a card, panel, sheet or form. `text-sm font-medium text-muted-foreground`, icon `size-4`.
  - Exempt: `PrivacyPage.vue` (legal text), `LandingPage.vue` (public marketing page), `ExportReportTemplate.vue` (export output). Markdown rendered with `v-html` (branch and channel descriptions) cannot use a component; its `##` and `###` get the `md` and `sm` classes.
- Field label: `text-xs text-muted-foreground`.
- Field value: `font-medium`.
- Below `text-xs`: `text-2xs` (11px), `text-3xs` (10px) and `text-4xs` (9px, map legend on mobile), for dense cards only. A new font-size name must also be added to `extendTailwindMerge` in `src/lib/utils.ts`, or `cn()` drops it next to a text color.

## Shape and depth

Corner radius (the base token is `--radius`, 0.375rem):
- Cards, panels, popovers, menus, thumbnails, drop zones: `rounded-lg`.
- Buttons, inputs, selects, textareas, menu items, alert banners: `rounded-md`.
- Badges, filter chips, segmented choices, checkboxes: `rounded-sm`. Filter chips and checkboxes have a 1px border.
- Avatars, `MobileFab`, indicator dots: `rounded-full`.
- `rounded-xl` and `rounded-2xl` are used only as `rounded-t-xl` on the top corners of a bottom sheet, apart from the shell surfaces: the bottom capsule and dock action are `rounded-full`, the Menü card is `rounded-3xl`, its rows are `rounded-2xl`, the command palette is `rounded-xl`. Plain `rounded` is not used.

Shadow:

| Utility | Value | Use |
|---|---|---|
| `shadow-card` | `--card-shadow`: `0 1px 0 #e2d9bd, 0 10px 20px -14px #1d201c66` (light), `0 1px 0 #00000055, 0 12px 22px -14px #000000cc` (dark) | cards, popovers, menus |
| `shadow-key` | `0 2px 0 var(--key-edge)` | `default` button |
| `shadow-key-outline` | `0 2px 0 var(--outline-shadow)` | `outline` button |
| `shadow-key-secondary` | `0 2px 0 var(--secondary-edge)` | unused: there is no `secondary` button variant |
| `shadow-key-destructive` | `0 2px 0 var(--destructive-edge)` | `destructive-solid` button |

- Buttons carry only their edge shadow (see `components.md`, Buttons).
- Other floating layers use `shadow-md`: dialogs, sheets, comboboxes, toasts, `MobileFab`, the cookie banner, map overlay panels and controls, carousel controls, the full-screen image viewer.
- Nothing else has a shadow: not inputs, selects, textareas, chips, tabs or thumbnails.
- Exempt: certificate and report export output, and map marker styles.

### Cards

- One box style for every repeated item: the `Card` primitive (`rounded-lg border bg-card p-4`, `compact` is `p-3`). Props and root element rules: `components.md`, Lists.
- Border color always comes from the base style: `style.css` applies `border-border` to every element. Do not write `border-border` or `border-border/NN` anywhere in `src/`. Colored borders with a meaning stay (`border-primary`, `border-destructive/50`, `border-success/30`, `border-dashed` drop zones).
- A card root has no background class other than `Card`'s `bg-card`: no `bg-background`, `bg-transparent` or `bg-muted/*`. A sub-panel inside a card (a stats box, a code box) may use `bg-muted/30`. A state tint on the root (deleted, headquarters) uses its tone (`bg-destructive/5`, `bg-primary/5`).
- Cards (the `Card` primitive, `ListRow` containers, `DetailSheet` sections) have `shadow-card`. No dot texture.
- Hover only on `interactive` cards: `hover:bg-accent/50`. `selected` is `border-primary bg-primary/5`.

## Auth layout (QSL card)

Public auth pages (login, register, password, SSO, Google link, OIDC consent) use `AuthLayout`: a static field map (`AuthBackground`) behind one card with `shadow-qsl` and an inset rule. From `md` up the card has two columns split by a dashed fold (brand and `AuthStamp` on the left, the page on the right); below `md` the brand is a header row. The theme toggle and version sit under the card. A page puts `AuthHeader` (title with a `foreground` rule, subtitle) first, and its inputs and buttons are `h-11` for 44px touch targets. `shadow-qsl` is used only here.

## Glass

- One utility, `trac-glass` (`src/style.css`): translucent background from the `--glass`, `--glass-border` and `--glass-highlight` tokens, `blur(24px) saturate(180%)`, `shadow-md` plus an inset highlight.
- Used on floating chrome and short-lived floating surfaces only: the bottom capsule, the Menü card, the command palette, dropdown menus (and submenus), select lists, popovers, the narrow compact header bar and map overlay controls.
- Not used on sheets, dialogs, cards, the sidebar, the canvas or the dock action (it is the view's primary button).
- Fallback: the `glass-off` class on `<html>` (transparency set to off, `prefers-reduced-transparency`, or no `backdrop-filter` support) makes the surface opaque `--popover` with a normal border and shadow. The user setting is in the user menu, the Menü card and the palette.

## Spacing

- List page wrapper: `space-y-4`. Detail page wrapper: `space-y-6`.
- Section separator: `<Separator class="my-8" />`.
- Grid gap: `gap-3` for card grids, `gap-4 lg:gap-6` on dashboard modules.
- No arbitrary pixel values (`[Npx]`). Use the Tailwind spacing scale; Tailwind 4 accepts any multiple of 0.25rem: `min-w-[120px]` → `min-w-30`, `w-[180px]` → `w-45`, `p-[3px]` → `p-0.75`, `ring-[3px]` → `ring-3`. `grep -rnE '\-\[[0-9.]+px\]' src` should find nothing. Below the scale, use the tokens in `src/style.css`: `blur-2xs` (2px), `blur-3xs` (1px).
- Chart heights come from `StatCard`'s `height` prop: `md` (`h-56 sm:h-60`) for bar and line charts, `lg` (`h-72 sm:h-80`) for heatmaps. Callers do not set chart heights.

## Icons

- `lucide-vue-next` only.
- Write square sizes as `size-N`, never `h-N w-N` (icons, avatars, boxes).
- Icons in text, buttons, badges, fields and menus: `size-3.5` (dense cards and badges), `size-4` (standard), `size-5` (emphasized headings), `size-6` (`MobileFab`).
- Placeholder and illustration icons (standing in for a missing image, or illustrating a page-level state): `size-8` inside cards and compact states, `size-12` at page level. `EmptyState` uses `size-6` (compact) and `size-8`.
- Avatars and boxes keep their own sizes, written as `size-N`.
- Icons inside a button take no `mr-*`/`ml-*`; the button's built-in `gap` spaces icon and text.
- Icon-only buttons use `IconButton`, which gives them an accessible name and a tooltip (see `accessibility.md`).

## Shared utility classes (`src/style.css`, `@layer components`)

Use these instead of re-declaring the same class strings:

- `trac-load-more-btn`: "Load more" button width (applied by `LoadMoreButton`).

Button looks come from `Button` variants and sizes, not from classes: destructive actions use `variant="destructive"`, small icon buttons `size="icon-xs"`, and header and card action groups `ActionMenu` (see `components.md`). The former `trac-page-action-btn`, `trac-top-actions`, `trac-btn-destructive-outlined`, `trac-btn-icon-destructive`, `trac-mobile-action-row`, `trac-card-action-btn`, `trac-icon-btn-xs`, `trac-chip-remove-btn`, `trac-sheet-actions` and `trac-sheet-btn` classes are gone (sheet footers get their layout from `SheetFooter`); do not bring them back.

Add a new `trac-*` class only when the same class string would otherwise repeat across several components.
