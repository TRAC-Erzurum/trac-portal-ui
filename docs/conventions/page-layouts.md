# Page layouts

Every page is one of three types. Copy the structure of a working page of the same type: `NetsPage.vue`, `OperatorsPage.vue` or `BranchesPage.vue` for lists; `BranchDetailPage.vue`, `ProfilePage.vue` or `AccountPage.vue` for detail; `DashboardPage.vue` for the home page.

## 1. List page

Structure, top to bottom, inside `<AppLayout :title="t('nav.<resource>')">`:

1. Page actions (create, import, export) in the `AppLayout` `#actions` slot.
2. `ListToolbar`.
3. `ListCountLine`.
4. Content: `ListRowSkeleton`, `EmptyState`, or the rows (`flex flex-col`, one column).
5. Load-more container (only when more pages exist).

**Tabbed list pages** (`NetsPage.vue`, `DisastersPage.vue`, `BranchInventoryPage.vue`, `AdminRequestsPage.vue`)
- Order: page header (title and page actions), then the tab bar (`PageTabs`, see components.md Tabs), then the selected tab's content.
- A list tab keeps this layout for its own content: toolbar, count line, rows, load more. Its filter keys use the tab's value as prefix. The toolbar never sits above the tab bar.

**Header**
- Use the `title` prop with a `nav.*` key, or omit it to use `t(route.meta.titleKey)`. The title is rendered as-is (never uppercased).
- Page actions never go in the toolbar. Wide: beside the title. Narrow: in a wrapping row under the large title.
- The breadcrumb (wide only, in the canvas top bar) is built by the shell. List pages do not set `breadcrumb-label`; there is no `breadcrumb-items` prop.
- The create button is the primary action: `variant="default" class="hidden lg:inline-flex"` with a `Plus` icon. Below `lg` the `MobileFab` replaces it. Other actions (import, export) and EmptyState actions are `outline`.

**Toolbar** (D59–D61)
- One bordered bar: search, then one segment per filter. An empty filter shows its label; an active one label, value and "✕". Selecting applies at once.
- From `lg` up, filters marked `collapses` move to the filter Sheet when the bar is narrower than 720px. Below `lg` all filters are in the Sheet, with a count badge.
- Active filters that are not visible in the bar show as tokens under it, plus "Temizle" from two up.

**Count line** (D58)
- `ListCountLine`: "shown/total entity", the optional exception shortcut, and the sort on the right.

**State** (D62): search, filters and sort live in the URL through `useListQuery` (see components.md).

**Content** (D54, D57, D65)
- One column of `ListRow`, full content width; no card grid. Rows respond to the list width, so the same rows work in tabs and widgets.
- Loading: `<ListRowSkeleton />` (6 rows), not a spinner. Empty or error: `EmptyState` in place of the rows.
- Grouping only on Envanter, Netler and Kanallar (`ListGroupHeader`).
- Dashboard widgets use the same rows without toolbar, count line or grouping.

**Load more**
- Show only when `hasMore && !isLoading`. Container `pt-4 pb-16 lg:pb-0` (room above the mobile FAB and bottom nav).
- Button: `<LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />`, centered. Never numbered pagination.

**Mobile FAB** (create action only; mobile only)
- `<MobileFab :label="t('...')" @click="..." />`. The icon defaults to `Plus`. It teleports into the dock slot beside the bottom capsule, so its place in the page template does not matter. A page renders at most one.
- Every list page with a create action has one; it shows below `lg` and the header create button shows from `lg` up, so exactly one is visible. Omit it on pages without a create action.
- A create flow that the command palette links to (`Nets`, `Logbook`) also opens on `?create=1`: watch `route.query.create`, open the sheet only if the user may create, then drop the query with `router.replace`.

## 2. Detail page

- Wrapper `div` with `space-y-6`.
- Header: `AppLayout` with the record name as `title` (or in the `#title` slot), plus `:breadcrumb-label` set to the record name or identifier. The content adds no second `<h1>`.
- Breadcrumb: built from route meta. Each detail route sets `meta.parent` (the parent route name); the trail is the parent (`t(parent.meta.titleKey)`, linked) then the current page (`breadcrumb-label`, else `t(meta.titleKey)`). Only routes with `meta.parent` show it: `/nets/:id`, `/operators/:id`, `/operators/:id/inventory`, `/contests/:id`, `/branches/:id`, `/branches/:id/inventory`, `/disasters/:id`, `/admin/feedback/:id`. No "home" root crumb.
- A custom title slot is acceptable when badges or status are needed (e.g. `BranchDetailPage`). A page-specific header component (e.g. `NetHeader`) is also acceptable.
- Header actions: one `ActionMenu` (`:visible="2"`) in the `AppLayout` `#actions` slot (beside the title; right of the compact bar on narrow): at most two `outline` buttons on wide screens, the rest in "⋯", everything in "⋯" below `lg`. Do not keep a second copy of the buttons for mobile. Section-level actions go in the `SectionHeader` `#actions` slot as `variant="outline" size="sm"`.
- Sections: `<section>` blocks separated by `<Separator class="my-8" />`. Section titles use `SectionHeader`.
- Tabs: the header block (logo or avatar, name, contact, status) stays above the tab bar, and the tab bar goes directly under it, followed by the selected tab's content (`BranchDetailPage.vue`, `ProfilePage.vue`, `AccountPage.vue`, `NetDetailPage.vue`). When sections become tabs, their separators and `SectionHeader`s go (see components.md Tabs). Use `Separator` only between sections inside one tab.
- Info grids: `grid grid-cols-1 sm:grid-cols-3 gap-y-4 gap-x-8`, each field a label (`text-xs text-muted-foreground`) over a value (`font-medium`).
- Filtered list sections (e.g. members, memberships): section header with the action on the right, then a `ListToolbar` (URL keys prefixed with the tab's value).
- Loading state: skeleton blocks that match the final layout (`bg-muted rounded-md animate-pulse`, `rounded-lg` for box-sized blocks).
- No `Card` wrappers around sections.

## 3. Dashboard (home) page

- `DashboardPage.vue` only composes block components from `src/components/dashboard/`, in `max-w-6xl space-y-4 lg:space-y-6`: active disasters, çevrim (guests: apply to a branch), quick actions, then a two-column grid (`lg:grid-cols-5`, 3 + 2). Narrow screens use one column ordered with `order-*`.
- A block with a header uses `DashboardWidget`. A block without data is not rendered; each block loads and fails on its own (skeleton, `EmptyState variant="error" compact` with retry).
- No filled (`default`) buttons on the dashboard; colour only as a small accent.

## Breakpoints

- Mobile: default (below 640px). `sm:` 640px, `md:` 768px, `lg:` 1024px, `xl:` 1280px.
- **Navigation breakpoint is `lg`.** Narrow = below `lg`; wide = `lg` and up. Narrow only: `lg:hidden`. Wide only: `hidden lg:flex`.

## No horizontal scrolling

- Content that does not fit wraps or reflows; it never scrolls sideways. Do not use `overflow-x-auto`, `overflow-x-scroll`, `snap-x` or CSS `overflow-x: auto`. Pages must work at 320px wide.
- Carousels and photo galleries swipe sideways as their normal way of working; that is not overflow.
- A table that would not fit becomes a list of compact `Card`s, one per row, with the fields in `flex flex-wrap gap-x-3 gap-y-1` (import previews). A narrow table keeps only its key columns and puts the other values on a second line (`text-xs text-muted-foreground`), as in contest standings.
- Long words, URLs and code wrap (`wrap-anywhere`; code blocks `white-space: pre-wrap; overflow-wrap: anywhere`). Toolbars and button rows use `flex flex-wrap`.

## Shell

`AppLayout` is the shell of every signed-in page (and the public pages that use it). Props: `title`, `breadcrumbLabel`, `fullBleed`. Slots: default, `#title` (title with status or badges), `#actions`. Pages add exactly one `<h1>`, the one the shell renders. `<main id="app-main">` is the scroll container, not the window. `fullBleed` (the map) has no header and renders no `#actions`.

- **Wide** (`lg` and up): the sidebar sits on the `bg-sidebar` page background; the page is a bordered `rounded-lg` canvas beside it. The sticky canvas top bar holds the sidebar collapse toggle, the breadcrumb (group, parent, current) and the pending-requests button. The `<h1>` (`text-3xl`) and `#actions` are at the top of the canvas content.
- **Narrow** (below `lg`): no sidebar or canvas. Routes without `meta.parent` show a large title with `#actions` under it. Routes with `meta.parent` use a compact glass bar: back button, truncated title, `#actions` on the right.

## Navigation

- `useNavItems` is the single source of the sections and their groups (Genel, Operasyon, Topluluk, Kişisel, Yönetim) for the sidebar, the Menü card, the palette and the breadcrumb. Add a navigation item there.
- **Sidebar** (`Sidebar`, wide): logo, search entry (opens the palette), grouped sections ("Yönetim", super admins only, folds), "Geri bildirim gönder", then the user card. The user menu holds "Hesabım", theme, language, transparency and sign-out. Collapsed state (`w-16` icon rail that expands on hover) is kept in `localStorage`.
- **Bottom capsule** (`BottomNav`, narrow): a floating glass capsule with "Ana Sayfa", "Harita" and "Menü" for every user, guests included, and the dock action (`MobileFab`) beside it. It shrinks while scrolling down. "Menü" carries a `bg-warning` dot when requests are pending.
- **Command palette** (`CommandPalette`, mounted once in `AppLayout`): `Ctrl+K` / `⌘K`, the sidebar search entry or the Menü card search field. Pages, actions and settings, filtered by the same permission rules as navigation.
- Permissions: an item the user cannot open is hidden, not greyed and not guarded by a toast. Route guards stay as the authority.

## Menü card

Below `lg`, `MobileMenuPanel` (mounted once in `AppLayout`, state in `useMenuPanel`) is a glass card above the capsule, over a `bg-black/25` scrim. It holds the palette search field, the profile row (or "Giriş yap"), pending requests, pinned items and the grouped sections. It closes on item pick, scrim tap, browser back, Escape and the "Kapat" capsule item. Items the user may not open are hidden.
