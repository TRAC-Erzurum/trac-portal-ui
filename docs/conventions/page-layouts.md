# Page layouts

Every page is one of three types. Copy the structure of a working page of the same type: `NetsPage.vue`, `OperatorsPage.vue` or `BranchesPage.vue` for lists; `BranchDetailPage.vue`, `ProfilePage.vue` or `AccountPage.vue` for detail; `DashboardPage.vue` for the home page.

## 1. List page

Structure, top to bottom, inside `<AppLayout :title="t('nav.<resource>')">`:

1. Wrapper `div` with `space-y-4`.
2. Filter bar and header actions.
3. Count line (only when not loading).
4. `<Separator />` (default spacing).
5. Content: loading skeletons, empty state, or the grid.
6. Load-more container (only when more pages exist).

**Header**
- Use the `title` prop with a `nav.*` key, or omit it to use `t(route.meta.titleKey)`. The title is rendered as-is (never uppercased).
- List pages and the dashboard have no breadcrumb. Do not set `breadcrumb-label`; there is no `breadcrumb-items` prop.

**Filter bar**
- Use `FilterBar`: `#search` for the `SearchInput`, the default slot for filters, `#actions` for page actions. It has one layout; list filters are never laid out by hand.
- Wide (`lg` and up): one wrapping row (`flex flex-wrap items-center gap-2`): search (`flex-1 min-w-60`), filters, actions pushed right. Select triggers are `w-45`; do not add width classes to filters or to `FilterBar`.
- Narrow: full-width search and a "Filtreler" button (`SlidersHorizontal`, active count in parentheses) that opens a `DetailSheet` with the filters stacked. Filters apply immediately; the footer has "Filtreleri temizle" and "Kapat".
- Pass `filters` (`ActiveFilter[]`, built with `filterChip` from `@/lib/filters`) for the values that differ from their default: they drive the count and the removable chips under the search row. When all filters share one model object, also pass `clear-all`.
- Status tabs in a filter area use `SegmentedControl`.
- The create button in `#actions` is the page's primary action: `variant="default" class="hidden lg:inline-flex"` with a `Plus` icon. Below `lg` the `MobileFab` replaces it.
- Other page actions (import, export) are `variant="outline"`. EmptyState actions are `outline` too.

**Count line**
- Format: `{{ items.length }}/{{ total }} {{ t('<feature>.nameEntity') }}`, shown as `text-sm text-muted-foreground` when `!isLoading`. The "shown / total" form is the convention on list pages.

**Content grid**
- Loading and loaded grids use the same classes: `grid grid-cols-1 lg:grid-cols-3 gap-3` on list pages. Some pages use `lg:grid-cols-2 xl:grid-cols-3`; prefer `lg:grid-cols-3` for new list pages.
- Loading: render skeleton cards (`<...CardSkeleton v-for>`), not a spinner.
- Empty: `EmptyState` in its default size. `compact` is for panels, sheets and widgets.

**Load more**
- Show only when `hasMore && !isLoading`. Container `pt-4 pb-16 lg:pb-0` (room above the mobile FAB and bottom nav).
- Button: `<LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />`. Never numbered pagination.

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
- Filtered list sections (e.g. members, memberships): section header with the action on the right, then a `FilterBar`.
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
