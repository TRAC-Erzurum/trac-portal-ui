# Components and interaction patterns

## Component structure

- Every component uses `<script setup lang="ts">`. No Options API.
- Props: `defineProps<Props>()` with a TypeScript interface. Emits: `defineEmits<{ ... }>()` with typed payloads.
- Prefer `computed` for derived state; `ref` for primitives and objects.
- Put reusable logic in `src/composables/` (see `file-structure.md`).
- Component file names are PascalCase. New components must have multi-word names (ESLint enforces this; `Captcha`, `Breadcrumb` and `Sidebar` are legacy exceptions).

## Primitives

- Use the existing shadcn-vue primitives from `@/components/ui/` (Button, Input, Select, Sheet, Dialog, DropdownMenu, Checkbox, Skeleton, Separator, Avatar, ...).
- `src/components/ui/` started from shadcn-vue but contains project changes: `Button` has the project variant set (see Buttons) and a `loading` prop, `Sheet` uses `z-[900]` and has fixed regions (see Sheets below), menus and selects use `z-[1000]`, and `date-time-picker`, `call-sign-input`, `password-input`, `tooltip` and `user-avatar` are our own. `App.vue` wraps the app in `TooltipProvider`. Do not regenerate these files from upstream.
- `Card` has project props (`compact`, `interactive`, `selected`, `as`); see Lists below.
- `src/components/ui/**` owns the design system: the primitives and their project styling live there, and design-system changes are made there. Feature work does not edit `ui/` and does not override a primitive's look from feature code (colors, borders, shadows, radius, padding). Layout classes (width, margin, flex/grid placement, padding that makes room for an inner icon) are allowed. Use a variant or prop instead (for example `DropdownMenuItem variant="destructive"`).
- `/design-system` shows every primitive and shared component with its variants, sizes and states in both themes; use it as the reference for examples.
- Do not add a new UI library. Do not use `Card` for page sections.

## Which component to use when

These come from `@/components/shared` unless noted. See them live at `/design-system` (development only).

| Need | Use | Not |
|---|---|---|
| Status, role or short label pill | `StatusBadge` with a tone from `@/lib/status-tones` | a `rounded-full` span with color classes |
| Message that stays on the page or in a form | `AlertBanner` | a tinted `div` |
| Short feedback after an action | `toast` (`vue-sonner`) | `AlertBanner` |
| Nothing to show in a list or section | `EmptyState` (`compact` in panels and sheets) | a centered `div` |
| Yes/no question before an action | `useConfirm()` (`@/composables`) | native `confirm()` |
| Confirmation that shows request progress or extra content | `ConfirmDialog` | a hand-built `Dialog` |
| Action that sends user input to the API (even an optional reason) | `FormSheet` (`destructive` for a reject) | a `Dialog` or `ConfirmDialog` with a field |
| Label, hint and error around a control | `FormField` | separate `Label` and error `p` |
| Create or edit form: the whole content is submitted by one button | `FormSheet` | `Sheet` with a hand-built footer |
| Details, help content, lists, or several independent actions in one panel | `DetailSheet` | `SheetContent` directly, `FormSheet` |
| Title row of a section | `SectionHeader` (`size="md"` page section, `size="sm"` inside a card, panel, sheet or form) | an `h2`/`h3` with repeated classes |
| Next page of a list | `LoadMoreButton` | a hand-built button |
| Create action on mobile | `MobileFab` | a fixed `Button` |
| Icon-only button | `IconButton` (`label` gives the `aria-label` and the tooltip) | `Button size="icon"` with `title` |
| Approve/reject a request | `ApproveRejectActions` | two hand-built `Button`s |
| Actions of a card or detail header | `ActionMenu` (visible buttons on wide screens, the rest in "⋯") | rows of buttons plus a separate mobile copy |
| Search and filters above a list | `ListToolbar` | Hand-built filter rows, repeated flex wrappers |
| Count, shortcut and sort of a list | `ListCountLine` | |
| A list item | `ListRow` | a card per item, `<table>` |
| Status inside a list row | `StatusDot` | `StatusBadge` |
| Sections of a page (tabs with counts) | `PageTabs` (see Tabs) | `SegmentedControl`, a toolbar filter, a row of buttons |
| One mode or view of one panel, widget or field | `SegmentedControl` (import from `SegmentedControl.vue`) | a row of toggle buttons; page sections |
| Opening an image (certificate, photo, screenshot) | `ImageViewer` (full screen, at every width) | a hand-built overlay, a `Dialog`, or a link to the file in a new tab |
| A full-screen working layer (certificate template editor) | `FullScreenLayer` | a hand-built overlay, `ui/dialog` |
| Tool options that must leave the page behind visible; a short save choice over the editor | `LowSheet` (`desktopPanel` for a centered panel) | `DetailSheet`, `ui/dialog` |

```vue
<StatusBadge :tone="CONTEST_PERIOD_STATUS_TONE[period.status]">{{ label }}</StatusBadge>

<FormSheet v-model:open="open" :title="t('...')" size="lg" :submitting="isSaving" @submit="save">
  <FormField v-slot="{ field }" :label="t('...')" required :error="nameError">
    <Input v-bind="field" v-model="name" />
  </FormField>
</FormSheet>
```

```ts
const confirm = useConfirm()
if (!(await confirm({ title: t('...'), confirmLabel: t('common.delete'), destructive: true }))) return
```

`FormField` notes:
- Bind `field` to the focusable control: `Input`, `Textarea`, `SelectTrigger`, `Checkbox`, `PasswordInput`, `CallSignInput`, `AutocompleteCombobox`.
- `DateTimePicker` has its own props: use `v-slot="{ id, invalid }"` with `:id` and `:invalid`.
- For radio cards, toggles and other sets of controls add `group` and pass `labelId` as `aria-labelledby` where the control accepts it.
- `label` and `hint` also exist as slots for rich content. They may be added or removed while the field is mounted.
- With a `#label` or `#hint` slot, put the control in `<template #default="{ field }">`.

`ConfirmDialog` notes:
- `confirmLabel` is required and names the action ("Sil", "Ayrıl", "Devam et"). There is no generic fallback; never use "Tamam", "Evet" or `common.confirm`.
- `loading` disables both buttons and blocks Escape. `confirmDisabled` blocks only the confirm button, for example until the user types a name.
- Put extra content (a warning, a blocked-reason text, the type-to-confirm field) in the default slot. Input that is sent to the API belongs in a `FormSheet` instead. It does not close on an outside click, and focus starts on Cancel.

`ImageViewer` notes:
- Props: `open` (`v-model:open`), `images: { src, alt }[]`, `index` (`v-model:index`), optional `title`, `description` and `loading`. Every image needs a real `alt`; it names the dialog when there is no `title`.
- The image sits centered (`object-contain`) on a black full-screen layer, with a white close button ("Kapat") top right. Escape closes it. With several images it shows previous/next arrows and a counter, and the arrow keys and a horizontal swipe change the image.
- `#actions` adds toolbar buttons next to close, for example a download `IconButton` with `variant="overlay"`. The default slot replaces the `<img>` (for example a certificate with its texts, see `CertificateViewer`); it is rendered in a box sized to the image's aspect ratio.
- It may open on top of a sheet (`z-[950]`, above sheets at 900); see Layers. A thumbnail or an inline preview in a form or editor stays at its own size; a click on it opens `ImageViewer`. Make the thumbnail a `<button>` with an `aria-label` and `cursor-zoom-in`.

`FullScreenLayer` notes:
- Props `open`, `label` (accessible name); emits `close-request` on Escape. It never closes itself and ignores outside clicks: the owner decides, for example after asking about unsaved changes. The slot is a flex column as tall as the screen, inside the safe areas.

`LowSheet` notes:
- Props `open` (`v-model:open`), `title`, `description`, `desktopPanel`; slots default and `#footer`. It is only as tall as its content, up to half the screen. Escape, the close button and a tap outside close it.
- `resize` reports the height it covers at the bottom of the viewport, so the page behind can keep the selection visible.

## Layers

From bottom to top:

| Layer | z |
|---|---|
| Form and detail sheets; a picker sheet opened over a form sheet (same value, later in the DOM) | 900 |
| `FullScreenLayer` | 920 |
| `LowSheet` | 930 |
| `ImageViewer` | 950 |
| Select, dropdown menu, popover | 1000 |
| `ConfirmDialog` | 1100 |

Sheets do not stack, with these approved exceptions in the certificate template flow: the template picker sheet and the template editor (`FullScreenLayer`) may open on top of a form sheet, and the editor opens `LowSheet` on top of itself. `ui/dialog` (`z-50`) is not used in this flow, because it would sit behind the sheets.

## Shell components

- `AppLayout`: the page shell. Props `title`, `breadcrumbLabel`, `fullBleed`; slots default, `#title` (title with badges or status) and `#actions` (page-level actions, not rendered with `fullBleed`). See [page-layouts.md](page-layouts.md).
- `MobileFab`: the create button below `lg`. It teleports into the `#mobile-dock` slot that `BottomNav` renders beside the capsule; outside `AppLayout` the target does not exist, so provide one (as `DesignSystemPage` does).
- `CommandPalette`: mounted once in `AppLayout`; open it through `useCommandPalette`. Do not add a second search dialog.

## Buttons

Variants (`@/components/ui/button`):

| Variant | Look | Use |
|---|---|---|
| `default` | solid primary, raised edge | the one primary action of a screen (list below) |
| `outline` | card fill, dark border, raised edge | every other action with text: secondary, edit, header and card actions, `EmptyState` actions |
| `ghost` | flat, no border | icon-only screen utilities, through `IconButton` |
| `destructive` | red outline | delete and other destructive actions on pages, cards and menus |
| `destructive-solid` | solid red, raised edge | the confirm button of a destructive `ConfirmDialog` |
| `link` | text link | inline text actions, such as "Temizle" in `ListToolbar`/`ToolbarFilter`; no height or padding |
| `overlay` | white on dark | icon buttons drawn on the `ImageViewer` layer |
| `floating` | round, raised | carousel previous/next `IconButton`s |

Sizes: `sm`, `default`, `lg`, and `icon-xs` (`size-6`), `icon-sm`, `icon`, `icon-lg` for icon-only buttons.

Look ("measured tactile"):
- `default`: `bg-primary text-primary-foreground`, 1px `key-edge` border, `shadow-key` and a 1px white highlight inside the top edge (`inset 0 1px 0`, white at 14%).
- `outline`: `bg-card`, 1px `outline-edge` border, `shadow-key-outline`.
- `destructive-solid`: `bg-destructive-solid text-destructive-foreground`, 1px `destructive-edge` border, `shadow-key-destructive`, same top highlight as `default`.
- `ghost` and `link` are flat: no border, no shadow. A text-only destructive action ("Reddet") is a ghost button with `text-destructive-strong`.
- Pressed (`:active`): moves down 2px and loses the edge shadow. Disabled: no shadow, reduced opacity. Focus: 2px `ring` outline with 2px offset.
- Text: `font-heading`, weight 600, normal case (no uppercase, so Turkish İ/ı stay correct), at most `tracking-wide`.

`default` (solid) is used only for:
- the `FormSheet` submit (and the primary submit of a sheet with a custom footer);
- the `ConfirmDialog` confirm (`destructive-solid` when `destructive`);
- a list page's create button (`hidden lg:inline-flex`) and its `MobileFab`;
- the auth page submits and the OIDC consent "allow" button;
- the guest "Giriş yap" button in a header or menu (other sign-in links in page content stay `outline`);
- the submit of a filter control ("Uygula", "N sonucu göster").

Every other text button is `outline`, including the button of an informational dialog, the "Düzenle" of a detail sheet and a `DetailSheet` footer action. Apart from the text-only destructive action above, `ghost` is not used on a button with text.

The only places that may style buttons differently are unauthenticated pages (sign-in, landing, register, password reset, shared report) and map overlay controls. Everywhere else follows this section.

Rules:
- `loading` prop: shows a spinner (it replaces a leading icon), keeps the label, disables the button and sets `aria-busy`. Do not swap the label to "…ing"/"Yükleniyor" text. `FormSheet` (`submitting`), `ConfirmDialog` (`loading`) and `LoadMoreButton` pass it.
- Icons inside a button need no margin (`mr-*`/`ml-*`); the button's `gap` spaces them.
- Icon-only buttons use `IconButton`, with a `label`. An action on a record in a row, card or page header is `variant="outline"` (go to page, download, full-screen preview, edit, the "⋯" of `ActionMenu`) or `variant="destructive"`. Screen utilities stay `ghost` (default): sheet close, sidebar collapse, map controls, password show/hide; image viewer and carousel controls use `overlay`/`floating`. It sets `aria-label` and shows a tooltip. Do not put `title` on buttons.
- Toggles use `SegmentedControl` (or `aria-pressed`/`aria-checked` styling with `aria-*:` variants), never a selected state through a conditional class.
- A raw `<button>` is allowed only for: clickable card or list-row roots, selection tiles (`role="radio"` inside a `role="radiogroup"`), image thumbnails, carousel dots and file drop zones. Everything else uses `Button` or `IconButton`.
- Size: page header buttons (including header `ActionMenu`s, `size="default"`) use the default size. Section, card, row, empty-state and in-form buttons use `sm`. Footer and auth buttons use the default size. Map overlay controls may stay smaller.
- Icons: a leading `size-4` icon says what the action is (`Plus` for add, `Download`, `Upload`). A trailing `ChevronRight`/`ArrowRight` means "go to". Footer buttons have none.
- "Add one more row" inside a form section, when it spans the width, is `variant="outline" class="w-full border-dashed"`.
- Wording comes from i18n: "Kaydet" `common.save`, "İptal" `common.cancel`, "Kapat" `common.close`, "Sil" `common.delete`. Do not add page-specific copies. Create and edit sheets both submit with "Kaydet"; pass `submitLabel` only when submitting does something else (send a request, import, approve).
- Removing or deleting something is `destructive`. Closing or clearing a selection is not.
- No `w-full sm:w-auto` on buttons. Do not override a button's colors, borders or radius from feature code; pick a variant.

Approve and reject a request with `ApproveRejectActions` (`@/components/shared`), never with two hand-built buttons:

- It is a sheet-footer pair: put it straight in the `#footer` slot (it renders the two buttons without a wrapper). "Reddet" (`destructive`) first, then "Onayla" (`outline`); default size, no icons.
- `processing` (`'approve'`, `'reject'` or `null`) shows the spinner on that button and disables both. `approveDisabled` blocks only approve (no role selected, a conflict).
- It only emits `approve` and `reject`. The role select, confirm dialog, reason sheet and permission checks stay at the call site.
- The OIDC consent screen is not a request: it has its own `DialogFooter` with "Reddet" (`outline`), then "İzin ver" (`default`).

Placement and order:
- List page create: `variant="default" class="hidden lg:inline-flex"` in the `AppLayout` `#actions` slot, plus `MobileFab` below `lg`.
- Other header actions and card actions: `ActionMenu`. Headers show at most 2 buttons on wide screens (`:visible="2"`); cards show the first action (usually Düzenle). The rest go in the "⋯" menu (`common.moreActions`), destructive items last. Below `lg` every action is in "⋯".
- No permission: leave the action out. Permission but the data blocks it: keep it and set `disabledReason` on the item (tooltip on the button, second line in the menu; `\n` between reasons). Do not print the reason as body text.
- Footers (sheet, dialog): right-aligned, secondary before primary (Cancel, then Save). A "Geri" button sits far left with `mr-auto`. Buttons are `min-w-24`; below `lg` each is `flex-1`, in one row, never stacked. `SheetFooter` and `DialogFooter` apply this to their direct `Button` children, so footer buttons carry no sizing classes.
- Footer buttons have no icons.
- In a `DetailSheet` footer with several actions, destructive ones come first (far left), then the others, then "Kapat". Sort a generated list with `destructiveFirst` (`@/lib/actions`).
- No `FormSheet` (create or edit) footer contains a delete button; only a `DetailSheet` footer that stands in for a row menu may. In an edit sheet, delete lives in the "⋯" menu in the sheet header, or in a "Tehlikeli bölge" row at the bottom of the sheet body (a `destructive` button with one line of explanation). Never in the footer.
- An informational dialog has a single `outline` "Kapat" button.

## Sheets

Feature code uses `FormSheet` or `DetailSheet` (`@/components/shared`), never `SheetContent` directly. A sheet whose whole content is submitted by one button is a `FormSheet`; every other sheet is a `DetailSheet`.

Regions (`@/components/ui/sheet`, used by both wrappers). Padding belongs to the regions, so the title, body text and footer buttons share one left edge:

| Region | Classes |
|---|---|
| `SheetContent` | `flex flex-col gap-0 p-0`, no padding of its own |
| `SheetHeader` | `shrink-0 px-4 sm:px-6 pt-4 pb-3 pr-12` (clear of the close button) |
| `SheetBody` | `min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4` |
| `SheetFooter` | `shrink-0 border-t bg-background px-4 sm:px-6 py-3 flex flex-row justify-end gap-3` (plus the safe-area inset at the bottom); sizes its direct `Button` children |

Width comes from the `size` prop (`SheetContent`, `FormSheet`, `DetailSheet`), for side sheets; below `sm` every sheet is full width. No feature file sets `max-w-*` or padding on a sheet.

| `size` | From `sm` |
|---|---|
| `sm` | `sm:max-w-md` (28rem) |
| `md` (default) | `sm:max-w-xl` (36rem) |
| `lg` | `sm:max-w-2xl` (42rem) |

A bottom sheet (`side="bottom"`, `DetailSheet` only) has the same regions; it is `85dvh` high with `rounded-t-xl`, and `size` does not apply.

`FormSheet`: props `open`, `title`, `description`, `size`, `submitLabel` (`common.save`), `cancelLabel` (`common.cancel`), `submitting` (submit `loading`, both buttons disabled), `submitDisabled`, `destructive` (submit `variant="destructive"`), `novalidate`, `bodyClass`, `class`; emits `update:open`, `submit`, `cancel`; slots default (fields), `#footer="{ cancel, submitting }"` (replaces the buttons; a `type="submit"` button still submits) and optional `#header-actions` (in the header, left of the close button; for a "⋯" `ActionMenu`).

`DetailSheet`: props `open`, `title`, `description`, `size`, `side` (`right` or `bottom`), `flush` (body without padding and `space-y`, for panels that manage their own padding, e.g. map search), `bodyClass`, `class`; emits `update:open`; slots default (body), optional `#footer="{ close }"` (no footer without it) and optional `#header-actions` (in the header, left of the close button; for a "⋯" `ActionMenu`).

## Editing: Sheet, not inline or separate pages

- Clicking an item opens a sheet sliding from the right. Use `FormSheet`: the form lives in the scrollable body; Save and Cancel are in the footer that stays visible.
- Do not implement inline editing or a separate edit route for a single record.
- Escape closes the sheet (reka-ui default; do not block it without reason).

## Lists

Every list is one column of labelled rows (#182, D54–D65), never a grid of cards.

- Always provide a loading state (`ListRowSkeleton`), an empty state (`EmptyState`) and the rows. The toolbar and count line stay visible when empty or failed.
- A per-type wrapper (`NetRow.vue`, ...) that maps an item to `ListRow` props is encouraged when the item appears in several lists. Import it by path.
- No translucent or blurred toolbars, sheets or rows (D71). Nothing scrolls sideways.

### `ListRow`

| Prop | Type | Notes |
|---|---|---|
| `title` | `string` | required, one line |
| `titleSecondary` | `string?` | after " · " in normal weight |
| `subtitle` | `string?` | muted, one line |
| `description` | `string?` | third line: one line wide, two lines stacked |
| `fields` | `{ label, value, numeric?, priority?: 1\|2\|3, width?: 'md'\|'lg' }[]` | labelled values; `priority` 2 hides below a 720px list, 3 up to 900px; the stacked layout shows all |
| `status` | `{ label, tone }[]?` | exceptions only. Pass `[]` on normal rows of a type with statuses (keeps columns aligned); omit for types without |
| `clickable` | `boolean?` | the title is a button covering the row, emits `select`; only to open a `DetailSheet` |
| `media` | `{ src, alt, side?: 'left'\|'right', count? }?` | right: 64px square with photo count (D69); left: 4:3 preview (D70) |
| `menu` | `ActionMenuItem[]?` | "⋯" from `lg` up, visible on hover, focus and touch. Pass `[]` on rows without actions in a list that has some |
| `dimmed` | `boolean?` | closed or refuted items |

**Row click:** a row click never navigates to another page. A row is either not clickable, or clicking it (or Enter on its focused title) opens a detail Sheet, the same on mobile and desktop. A page is reached only through an explicit button on the right of the row: `<RowLinkButton :to :label />` in the `actions` slot. `ListRow` has no `to`/`href` prop and drops extra attributes and listeners; hand-built rows and cards in lists follow the same rule, with hover and pointer cursor only when they open a Sheet.

Slots: `title-suffix` (hidden-item `EyeOff`, gözlem status dots), `actions` (icon buttons that stay on every screen: go to page, download and full-screen preview only), `media`, `leading` (small icon before the title) and `meta` (line under the subtitle with its own links).

- Below `lg` there is no "⋯": the actions go in the Sheet footer (or are on the detail page). An action the user may not perform is not passed.
- Interactive content inside a row needs `relative z-10` (the `actions` and `menu` areas already have it).
- The row measures its own width (container query), so it needs no wrapper.

### `ListToolbar`, `ListCountLine`

```vue
<ListToolbar v-model:search="state.search" :search-placeholder="..." :filters="filters" :total="total" :entity="..." @change="set" />
<ListCountLine :shown="items.length" :total="total" :entity="..." :loading="isLoading"
  :shortcut="shortcut" :sort="state.sort" :sort-options="sortOptions" @change="set" />
```

- `ListToolbar` props: `search?`, `searchPlaceholder?`, `filters?: ListFilter[]`, `total?`, `entity?`. Events: `update:search`, `change(values)`.
- `ListFilter` (`@/lib/filters`): `{ key, label, value, options: { value, label, count? }[], defaultValue?, collapses? }` or `{ type: 'date-range', key, label, from, to, fromKey?, toKey?, collapses? }`. `''` is the "all" value: include `{ value: '', label: t('list.all') }` where the filter has one.
- Build options with `withFacetCounts(options, facets, key)` (enums) or `facetOptions(facets, key, label?)` (ids, free values).
- `ListCountLine` props: `total`, `shown?`, `entity`, `loading?`, `shortcut?: { key, value, current, count, label, tone }`, `sort?`, `sortOptions?` (default first; no control below two). Event: `change(values)`.
- Page actions (create, import) go to the page header / `MobileFab`, not the toolbar.
- `ToolbarFilter` is internal to these two.

### `ListGroupHeader`, `ListRowSkeleton`, `StatusDot`

- `ListGroupHeader` (`label`, `count?`): only Envanter (root category), Netler (month), Kanallar (type), and only when the sort starts with that key. `count` is the group total from the facets. Split rows with `groupConsecutive`.
- `ListRowSkeleton` (`count = 6`, `media?: 'left'\|'right'`).
- `StatusDot` (`tone`, default slot): status inside rows. `StatusBadge` stays for headers and sheets. Hidden "normal" statuses: `isListException` in `status-tones.ts`.

### List state: `useListQuery`

```ts
const { state, applied, params, set, reset } = useListQuery(
  { search: '', status: '', from: '', to: '', sort: 'newest' },
  { allowed: { status: ['UNCONFIRMED', 'CONFIRMED', 'NET'], from: isCalendarDay, to: isCalendarDay, sort: ['newest', 'oldest'] } },
)
watch(params, reload)
```

- Keys are the API parameter names; `''` means "all". Defaults are not written to the URL, unknown values are dropped, changes use `router.replace`, pagination stays out of the URL.
- `state` drives the controls; `applied` (all keys) and `params` (non-default keys) follow it, `search` after 300 ms. Fetch from these, without a second debounce.
- `prefix: 'members'` for a tab on a detail page (`members.search=`). The prefix is the tab's value (see Tabs).
- `facets` (`@/types/facets`) come with the first page only: keep them on "load more".

## Tabs

Tabs split one page into sections. They use the underline style with counts, built on the `ui/tabs` primitive (`Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`), which owns the look. Feature code does not restyle it.

**Tabs or `SegmentedControl`**
- Sections of a page are `PageTabs`. Never `SegmentedControl`, a toolbar filter or a row of buttons.
- `SegmentedControl` is for one mode or view of one panel, widget or field. Its remaining uses are: the profile map layer switch (`MapCard`), `FeedbackMarkdownField` (write/preview), `CommChannelFormFields` (repeater mode), `ContestSheet`, `UserMenu` and the net statistics geography switch. Do not add a new use for page sections.
- A panel that is not a page, such as the map sidebar's Ara/Ölçüm switch, may use `ui/tabs` directly. It has no URL key and no count.

**`PageTabs`** (`@/components/shared/PageTabs.vue`; URL state from `usePageTab` in `@/composables/usePageTab.ts`)
- Each tab has a value, a label, an optional count with its tone and an optional visibility flag. The tabs are in display order, with one default tab.
- **Visibility**: a tab the user may not see is not rendered. A missing permission hides the tab, never disables it. If only one tab is visible, no tab bar renders and that tab's content shows directly.
- **Content**: only the selected tab's content is mounted. Maps and charts mount when their tab opens. The page's data loads on page load and stays in the page, so switching tabs does not refetch.

**URL**
- The selected tab is the query key `tab`. The default tab is not written: `/branches/x`, not `?tab=overview`.
- Selecting a tab pushes a history entry, so back and forward move between tabs. Filters inside a tab keep using `replace`.
- Other query keys stay. Keys scoped to a tab keep the tab's value as their prefix (`members.search`).
- An unknown or hidden `tab` value falls back to the default with `replace`.

**Counts**
- Only a tab whose content is one record list with a known total shows a count. Forms, summaries, maps and statistics have no count.
- The count equals that list's total for the tab's current filters, the same number as its `ListCountLine`.
- Before the first response there is no count: no `0`, no spinner. A real `0` is shown (`Plan 0`). Counts above 999 show as `999+`.
- Tone is neutral by default. Use `warning` only for items the user should act on; it keeps its look on the active tab.

**Placement, overflow and sticky**
- On a detail page the bar sits directly under the header block; on a list page directly under the page header. It spans the content width, and the content starts `pt-4` below it.
- The bar never wraps and never scrolls sideways. Tabs that do not fit move into a trailing **"Daha fazla"** menu at every width. The trigger looks like a tab with a `ChevronDown` icon; menu items show the label and the count, muted and right-aligned.
- The selected tab is always in the bar. If it would not fit, it takes the last visible slot and the tab it displaces moves into the menu.
- The bar is sticky with `bg-background`. Wide: below the canvas top bar (`lg:top-12`). Narrow: below the compact bar, including the safe-area inset.

**Keyboard and screen readers**
- Arrow keys, Home and End move focus without selecting. Enter or Space selects, so moving focus never writes history.
- The count is part of the accessible name, for example "Üyeler, 24".

**Headings inside a tab**
- When a whole section becomes a tab, its `SectionHeader` goes: the tab label replaces it. Keep the section's subtitle as the first line of the tab (`text-xs text-muted-foreground`).
- Section-level buttons (create, link) move to a right-aligned row at the top of the tab (`flex justify-end`), with the same variant and size.
- A tab that holds several sections keeps those sections' `SectionHeader`s.

**Limits**
- Tabs are never nested.
- Status filters on a list stay in the toolbar (`ListToolbar`). A status tab needs an owner decision.
- The dashboard has no tabs.

## Cards

Cards are for boxes that are not lists.

- Every card is built on `Card` (`@/components/ui/card`). Do not draw a bordered box with a raw `div`, also not for an item written inline in a page or sheet.
- A card's skeleton uses the same `Card` and the same `compact` value as the card, so loading and loaded sizes match.

### `Card`

`Card` is `rounded-lg border bg-card p-4 flex flex-col gap-3`. Props:

| Prop | Effect | Use for |
|---|---|---|
| `compact` | `p-3 gap-2` | dense boxes, pickers |
| `interactive` | pointer, `hover:bg-accent/50`, focus ring | the whole card is a link or a button |
| `selected` | `border-primary bg-primary/5` | the chosen item in a picker |
| `as` | root element, default `div` | `RouterLink`, `button`, `article`, `section` |

Parts: `CardHeader` (title and badge left, "⋯" menu right), `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` (right-aligned actions). They carry no padding; spacing comes from `Card`.

Root element:
- A card that navigates when clicked: `<Card as="RouterLink" :to="..." interactive>`. Never a `button` or `div` with `router.push`.
- A card that selects something or opens a sheet: `<Card as="button" interactive>` (`type="button"` is set for you).
- A card with its own buttons or links (edit, "⋯" menu, detail): a `div` root, not `interactive`; its title is the link or button that opens it. Never nest an interactive element inside a `button` or `RouterLink`.
- A card without `interactive` has no hover effect and no `transition-*` class.

```vue
<Card as="RouterLink" :to="`/nets/${net.id}`" compact interactive>...</Card>
<Card as="button" compact interactive :selected="picked === item.id" @click="picked = item.id">...</Card>
```
- Pagination is "Load more" only (see `page-layouts.md`). No numbered pagination.

## Sections and separators

- Separate major sections with `<Separator class="my-8" />`.
- Do not wrap page sections in `Card`. `Card` is for repeated list items only. Dashboard grid items (`StatCard`, `DashboardWidget`) are repeated items and use `Card`.
- Avoid `text-center` for content blocks; `EmptyState` is the one exception.
- Full-width page content. No `max-w-*` on feature pages; auth pages are the exception.

## Progress and participation

- `ProgressBar` (`components/shared/ProgressBar.vue`): progress toward a whole-number target such as an award threshold. One segment per unit, a continuous bar above 30. Pass `value`, `max` and an accessible `label`. Do not draw an inline bar.
- `ParticipationCalendar` (`components/shared/ParticipationCalendar.vue`): the 12-month çevrim participation grid on the operator card.

## Confirmations and feedback

- Confirmation: `useConfirm()`, or `ConfirmDialog` when the dialog must stay open during a request. Never use native `confirm()`.
- `useConfirm()` resolves to `false` on Cancel, Escape or when another request replaces it. It also works in `onBeforeRouteLeave`, which accepts a promise. It cannot be used in `beforeunload`.
- A `toast` (`vue-sonner`) reports the result of an action the user just took. Every successful create, update and delete shows `toast.success` with "<object> <past-tense verb>" ("Net created", "Member deleted"). Server errors that have no field to attach to show `toast.error(translateError(…))` (see `i18n.md`).
- `AlertBanner` shows a lasting state of the page or sheet (archived, waiting for approval, integration not enabled, similar observation found).
- Load failures and validation errors are never toasts.
- Show loading state with a `ref<boolean>` and `try/catch/finally`; pass it to the triggering button's `loading` prop.

## Forms

- Every field is wrapped in `FormField`; no raw `Label`, no hand-drawn `*`. Every required field sets `required`.
- The hint sits under the control; an error replaces it in the same place.
- Validation goes through `useFormValidation` (`src/composables/useFormValidation.ts`): a field's error shows after it loses focus (`@blur="touchField(name)"`); `submitForm()` shows all errors and focuses the first invalid field.
- Validation errors are never toasts.
- The submit button is never disabled because the form is invalid or incomplete, only while submitting or when the action is already done.
- One column by default. `sm:grid-cols-2` only for pairs that form one value: start/end date-time, frequency/offset, latitude/longitude.
- Form sections: `SectionHeader size="sm" as="h3"`, separated by `space-y-6`; no `Separator`. Inside a section the identifying field comes first, then required, then optional fields.
- Keep forms short; prefer selects and presets over free text when the domain allows.
