# Page layouts

Every page is one of three types. Copy the structure of a working page of the same type: `NetsPage.vue`, `OperatorsPage.vue` or `BranchesPage.vue` for lists; `BranchDetailPage.vue`, `ProfilePage.vue` or `AccountPage.vue` for detail; `DashboardPage.vue` for the home page.

## 1. List page

Structure, top to bottom, inside `<AppLayout :title="t('nav.<resource>')">`:

1. Page actions (create, import): `AppLayout`'s `#actions` slot where it exists, otherwise a `flex justify-end gap-2` row.
2. `ListToolbar`.
3. `ListCountLine`.
4. Content: `ListRowSkeleton`, `EmptyState`, or the rows (`flex flex-col`, one column).
5. Load-more container (only when more pages exist).

**Header**
- Use the `title` prop with a `nav.*` key, or omit it to use `t(route.meta.titleKey)`. The title is rendered as-is (never uppercased).
- List pages and the dashboard have no breadcrumb. Do not set `breadcrumb-label`; there is no `breadcrumb-items` prop.
- The create button is the primary action: `variant="default" class="hidden lg:inline-flex"` with a `Plus` icon. Below `lg` the `MobileFab` replaces it. Other actions and EmptyState actions are `outline`.

**Toolbar** (D59–D61)
- One bordered bar: search, then one segment per filter. An empty filter shows its label; an active one label, value and "✕". Selecting applies at once.
- From `lg` up, filters marked `collapses` move to the filter Sheet when the bar is narrower than 720px. Below `lg` all filters are in the Sheet, with a count badge.
- Active filters that are not visible in the bar show as tokens under it, plus "Temizle" from two up.
- Lists that are not migrated yet still use `FilterBar`; do not add new uses.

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
- `<MobileFab :label="t('...')" @click="..." />`. The icon defaults to `Plus`.
- Every list page with a create action has one; it shows below `lg` and the header create button shows from `lg` up, so exactly one is visible. Omit it on pages without a create action.

## 2. Detail page

- Wrapper `div` with `space-y-6`.
- Header: `AppLayout` with the record name as `title` (or in the `#title` slot), plus `:breadcrumb-label` set to the record name or identifier. The content adds no second `<h1>`.
- Breadcrumb: built from route meta. Each detail route sets `meta.parent` (the parent route name); the trail is the parent (`t(parent.meta.titleKey)`, linked) then the current page (`breadcrumb-label`, else `t(meta.titleKey)`). Only routes with `meta.parent` show it: `/nets/:id`, `/operators/:id`, `/operators/:id/inventory`, `/contests/:id`, `/branches/:id`, `/branches/:id/inventory`, `/disasters/:id`, `/admin/feedback/:id`. No "home" root crumb.
- A custom title slot is acceptable when badges or status are needed (e.g. `BranchDetailPage`). A page-specific header component (e.g. `NetHeader`) is also acceptable.
- Header actions: one `ActionMenu` (`:visible="2"`): at most two `outline` buttons on wide screens, the rest in "⋯", everything in "⋯" below `lg`. Do not keep a second copy of the buttons for mobile. Section-level actions go in the `SectionHeader` `#actions` slot as `variant="outline" size="sm"`.
- Sections: `<section>` blocks separated by `<Separator class="my-8" />`. Section titles use `SectionHeader`.
- Info grids: `grid grid-cols-1 sm:grid-cols-3 gap-y-4 gap-x-8`, each field a label (`text-xs text-muted-foreground`) over a value (`font-medium`).
- Filtered list sections (e.g. members, memberships): section header with the action on the right, then a `ListToolbar` (URL keys prefixed with the tab name).
- Loading state: skeleton blocks that match the final layout (`bg-muted rounded-md animate-pulse`, `rounded-lg` for box-sized blocks).
- No `Card` wrappers around sections.

## 3. Dashboard (home) page

- `DashboardPage.vue` composes feature modules from `src/components/dashboard/` in a responsive grid: `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6`.
- Reuse feature components (`ActivityFeed`, `PersonalStatsModule`) instead of duplicating their markup.
- Banners and alerts sit above the grid with `mb-4 lg:mb-6`.

## Breakpoints

- Mobile: default (below 640px). `sm:` 640px, `md:` 768px, `lg:` 1024px, `xl:` 1280px.
- **Navigation breakpoint is `lg`.** Narrow = below `lg`; wide = `lg` and up. Narrow only: `lg:hidden`. Wide only: `hidden lg:flex`.

## No horizontal scrolling

- Content that does not fit wraps or reflows; it never scrolls sideways. Do not use `overflow-x-auto`, `overflow-x-scroll`, `snap-x` or CSS `overflow-x: auto`. Pages must work at 320px wide.
- Carousels and photo galleries swipe sideways as their normal way of working; that is not overflow (`DashboardCarousel`).
- A table that would not fit becomes a list of compact `Card`s, one per row, with the fields in `flex flex-wrap gap-x-3 gap-y-1` (import previews). A narrow table keeps only its key columns and puts the other values on a second line (`text-xs text-muted-foreground`), as in contest standings.
- Long words, URLs and code wrap (`wrap-anywhere`; code blocks `white-space: pre-wrap; overflow-wrap: anywhere`). Toolbars and button rows use `flex flex-wrap`.

## Navigation

- **Narrow** (below `lg`):
  - `BottomNav` has exactly three items for every user, guests included: "Ana Sayfa" (`/dashboard`), "Harita" (`/map`), "Menü". "Menü" toggles the full-screen menu panel (`useMenuPanel()`); "Ana Sayfa" and "Harita" close it. "Menü" shows active while the panel is open and a `bg-warning` dot when requests are pending for a user who can see `/admin/requests`. Every other page is reached through the menu panel.
  - The header holds only the page `<h1>`, plus a back button (`IconButton` `size="icon-sm"`, `ArrowLeft`, "Geri") on routes with `meta.parent`. It goes back in history when the previous entry is inside the app, else to the parent route. No user menu or pending-requests button.
  - `MobileFab` sits above the bottom bar (`bottom-20`).
- **Wide** (`lg` and up):
  - `Sidebar` lists the app sections and "Geri bildirim gönder" at its bottom. It is rendered only from `lg` up and has two states: `w-64` expanded and a `w-16` icon rail that expands on hover, switched with the toggle at its bottom.
  - The header holds the title, the pending-requests button (text always visible) and the user menu (personal items, the Yönetim section for super admins, Çıkış).
- Permissions: an item the user cannot open is hidden, not greyed and not guarded by a toast. Route guards stay as the authority.

## Menü panel

Below `lg`, `MobileMenuPanel` (mounted once in `AppLayout`, state in `useMenuPanel`) is a full-screen panel above the bottom bar, without backdrop. It closes on item pick, browser back and Escape. App sections come from `useNavItems`, shared with `Sidebar`; items the user may not open are hidden. Add a new navigation item there, or to the panel's `adminItems` for super admin pages.
