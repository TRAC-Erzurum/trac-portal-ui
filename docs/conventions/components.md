# Components and interaction patterns

## Component structure

- Every component uses `<script setup lang="ts">`. No Options API.
- Props: `defineProps<Props>()` with a TypeScript interface. Emits: `defineEmits<{ ... }>()` with typed payloads.
- Prefer `computed` for derived state; `ref` for primitives and objects.
- Put reusable logic in `src/composables/` (see `file-structure.md`).
- Component file names are PascalCase. New components must have multi-word names (ESLint enforces this; `Captcha`, `Breadcrumb` and `Sidebar` are legacy exceptions).

## Primitives

- Use the existing shadcn-vue primitives from `@/components/ui/` (Button, Input, Select, Sheet, Dialog, DropdownMenu, Checkbox, Skeleton, Separator, Avatar, ...).
- `src/components/ui/` started from shadcn-vue but contains project changes: every `Button` variant is outlined, `Sheet` uses `z-[900]`, menus and selects use `z-[1000]`, and `date-time-picker`, `call-sign-input`, `password-input` and `user-avatar` are our own. Do not regenerate these files from upstream.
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
| Confirmation that shows request progress, extra content or a required input | `ConfirmDialog` | a hand-built `Dialog` |
| Label, hint and error around a control | `FormField` | separate `Label` and error `p` |
| Create or edit form | `FormSheet` | `Sheet` with a hand-built footer |
| Details, or several independent forms in one panel | `Sheet` | `FormSheet` |
| Title row of a section | `SectionHeader` (`size="md"` page section, `size="sm"` inside a card, panel, sheet or form) | an `h2`/`h3` with repeated classes |
| Next page of a list | `LoadMoreButton` | a hand-built button |
| Create action on mobile | `MobileFab` | a fixed `Button` |
| Search, filters and actions above a list | `FilterBar` | repeated flex wrappers |
| One choice among a few short options | `SegmentedControl` (import from `SegmentedControl.vue`) | a row of toggle buttons |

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
- `loading` disables both buttons and blocks Escape. `confirmDisabled` blocks only the confirm button, for example until the user types a name.
- Put extra content (a warning, a field) in the default slot. It does not close on an outside click, and focus starts on Cancel.

## Buttons

- Every button uses `variant="outline"`. Solid (`default`) buttons are not used in pages or feature components.
- Edit and secondary actions: `variant="outline" size="sm"` with an icon and text.
- Destructive actions: `trac-btn-destructive-outlined`.

## Editing: Sheet, not inline or separate pages

- Clicking an item opens a `Sheet` sliding from the right (the `SheetContent` default). Use `FormSheet`: the form lives in the scrollable body; Save and Cancel are in the footer that stays visible.
- Do not implement inline editing or a separate edit route for a single record.
- Escape closes the sheet (reka-ui default; do not block it without reason).

## Lists

- Always provide a loading skeleton, an empty state, and the list.
- Use shared card components from `src/components/shared/` (`NetCard`, `OperatorCard`, `BranchCard`, `CommunicationChannelCard`, `MemberCard`, ...) before creating a new card.
- Every card is built on `Card` (`@/components/ui/card`). Do not draw a bordered box with a raw `div`, also not for an item written inline in a page or sheet.
- A card's skeleton uses the same `Card` and the same `compact` value as the card, so loading and loaded sizes match.

### `Card`

`Card` is `rounded-lg border bg-card p-4 flex flex-col gap-3`. Props:

| Prop | Effect | Use for |
|---|---|---|
| `compact` | `p-3 gap-2` | dense lists (`NetCard` `compact`, `CommunicationChannelCard`) |
| `interactive` | pointer, `hover:bg-accent/50`, focus ring | the whole card is a link or a button |
| `selected` | `border-primary bg-primary/5` | the chosen item in a picker |
| `as` | root element, default `div` | `RouterLink`, `button`, `article`, `section` |

Parts: `CardHeader` (title and badge left, "⋯" menu right), `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` (right-aligned actions). They carry no padding; spacing comes from `Card`.

Root element:
- A card that navigates when clicked: `<Card as="RouterLink" :to="..." interactive>`. Never a `button` or `div` with `router.push`.
- A card that selects something or opens a sheet: `<Card as="button" interactive>` (`type="button"` is set for you).
- A card with its own buttons or links (edit, "⋯" menu, detail): a `div` root (`article` for `ObservationCard`), not `interactive`; its title is the link or button that opens it. Never nest an interactive element inside a `button` or `RouterLink`.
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

## Confirmations and feedback

- Confirmation: `useConfirm()`, or `ConfirmDialog` when the dialog must stay open during a request. Never use native `confirm()`.
- `useConfirm()` resolves to `false` on Cancel, Escape or when another request replaces it. It also works in `onBeforeRouteLeave`, which accepts a promise. It cannot be used in `beforeunload`.
- Success, info and error feedback: `toast` from `vue-sonner`. Error text goes through `translateError()` (see `i18n.md`).
- Show loading state with a `ref<boolean>` and `try/catch/finally`; disable the triggering control while busy.

## Forms

- Client-side validation with `useFormValidation` (`src/composables/useFormValidation.ts`). Show field-level messages next to the field.
- Keep forms short; prefer selects and presets over free text when the domain allows.
