# File structure and imports

## Where things go

| Need | Location |
|---|---|
| Shared UI piece used across features | `src/components/shared/` (export from `index.ts`) |
| Feature-specific component | `src/components/<feature>/` |
| shadcn-vue based primitive | `src/components/ui/` (owns the design system; edit only in design-system work) |
| Vue reactive logic (`useX`, `getX`) | `src/composables/` (export from `index.ts`) |
| Pure function, formatter, API client | `src/lib/` |
| Route-level page | `src/pages/<feature>/` |
| Development-only page | `src/pages/dev/`, registered in the router only when `import.meta.env.DEV` |
| Domain status to color tone | `src/lib/status-tones.ts` |
| Pinia store | `src/stores/` |
| Shared TypeScript types | `src/types/` |
| Static constants | `src/constants/` |
| Translations | `src/i18n/locales/` |

Check existing utilities before creating new ones:

- `getAvatarUrl`, `useAvatarUrl` (`@/composables`)
- `useFormat` (`@/composables`): display dates, times and numbers (see `i18n.md`)
- `istanbulDay` (`@/lib/istanbul-day`): calendar day (YYYY-MM-DD) in Europe/Istanbul, the API's day boundary
- `formatCallSign`, `formatFrequency` (`@/lib/formatters`)
- `roleTone` and the `*_TONE` maps (`@/lib/status-tones`): tone of a status, for `StatusBadge`.
- `useConfirm` (`@/composables`): promise-based confirmation
- `useTokenColor` (`@/composables`): color tokens as `rgb()` strings for ECharts and Leaflet
- `cn` (`@/lib/utils`): class merging with `clsx` + `tailwind-merge`
- `translateError` (`@/i18n`)
- `DateTimePicker` (`@/components/ui/date-time-picker`): date or date + time input in the app UI language. Do not use native `type="date"`/`"time"`/`"datetime-local"` inputs; they follow the browser language. Its value is a wall-clock string; contest and QSO times are read as UTC and converted with `utcInputToIso` (`@/lib/local-date-time`) at the API boundary; mark such fields with a "UTC" hint.
- `SegmentedControl` (`@/components/shared/SegmentedControl.vue`): a single choice among a few short options
- Shared cards and design system components from `@/components/shared` (see the table in `components.md`)

## Import order (script block)

All imports sit at the top of `<script setup>`, before any other code. Groups, in order:

1. `vue`, `vue-router`, `vue-i18n`
2. `vue-sonner`
3. `lucide-vue-next`
4. `@/components/...` (alphabetical by path)
5. `@/stores/...`, `@/composables/...`
6. `@/i18n`
7. `@/lib/...` (value and `type` imports from the same module together)
8. `@/data/...`, `@/constants/...`

Within a group, sort by imported symbol name (lucide icons A to Z).

## Other rules

- Use the `@/` alias for `src/`. Relative imports are for files in the same folder.
- Do not import from another feature's internals; promote shared pieces to `components/shared/` or `lib/` instead.
- Package manager: yarn only.
