# Accessibility

- All interactive elements are keyboard-focusable and show a visible focus indicator. Do not remove outlines without a replacement.
- Escape closes dialogs and sheets. reka-ui primitives provide focus trapping; keep it intact.
- Icon-only buttons need an accessible name and a tooltip: use `IconButton` with `label` (it sets `aria-label` and wraps the button in `Tooltip`). Do not use `title` on buttons; it is not shown on touch and is read inconsistently. Decorative icons get `aria-hidden="true"`.
- Toggle state is exposed with `aria-pressed` (toggle buttons) or `role="radio"` + `aria-checked` (one choice of several, as in `SegmentedControl`), and styled with `aria-*:` variants.
- A button that is busy uses `loading`, which sets `aria-busy` and disables it.
- Images need meaningful `alt` text; decorative images use `alt=""`.
- Announce dynamic changes that a user cannot see (async results, counts) through a live region or a toast.
- Contrast: 4.5:1 for normal text, 3:1 for large text, in both light and dark themes.
- Never rely on color alone. Pair status colors with text or an icon.
- Headings follow a logical order: one `h1` comes from `AppLayout`; sections use `SectionHeader` (`h3` by default; set `as` for the level, `size` only changes the look).
- Respect `prefers-reduced-motion` for any new animation.
- List filters and sort: the trigger opens with Enter, Space or ArrowDown; arrows (Home/End) move through the radios without selecting; Enter or Space selects; Esc closes and returns focus to the trigger.
- A list row has one row-wide link or button (its title); other controls sit above it and are never nested inside it.
