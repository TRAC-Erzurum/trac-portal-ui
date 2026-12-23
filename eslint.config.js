import js from '@eslint/js'
import betterTailwindcss from 'eslint-plugin-better-tailwindcss'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'

// Raw palette classes and one-off font sizes have a token in src/style.css.
// Exceptions and the places this rule cannot see: docs/conventions/design-system.md.
const paletteClass = (hues, replacement) => ({
  pattern: `(?:^|[:!])[a-z-]+-(?:${hues})-(?:50|[1-9]00|950)(?:/\\S+)?!?$`,
  message: `Raw palette class. Use ${replacement}.`,
})

const restrictedClasses = [
  paletteClass('red|rose', '`destructive` (fill, tint, border) or `destructive-strong` (text)'),
  paletteClass('orange', '`severity-high` (fill, tint, border) or `severity-high-strong` (text)'),
  paletteClass('amber|yellow', '`warning` (fill, tint, border) or `warning-strong` (text)'),
  paletteClass('green|emerald|lime', '`success` (fill, tint, border) or `success-strong` (text)'),
  paletteClass('blue|sky', '`info` (fill, tint, border) or `info-strong` (text)'),
  paletteClass(
    'slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe',
    'a neutral token: `muted`, `muted-foreground`, `foreground`, `accent` or `border`',
  ),
  paletteClass(
    'teal|cyan|indigo|violet|purple|fuchsia|pink',
    '`primary` or `chart-1` to `chart-5`; these hues carry no status meaning',
  ),
  { pattern: '(?:^|[:!])text-\\[10px\\]', message: 'Use `text-3xs` instead of `text-[10px]`.' },
  { pattern: '(?:^|[:!])text-\\[11px\\]', message: 'Use `text-2xs` instead of `text-[11px]`.' },
]

const classStrings = [{ type: 'strings' }, { type: 'objectKeys' }, { type: 'objectValues' }]
const returnedClassStrings = [{ type: 'anonymousFunctionReturn', match: classStrings }]

export default tseslint.config(
  {
    ignores: ['dist', 'node_modules', 'coverage'],
  },
  {
    files: ['**/*.{ts,vue}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Unused args/vars prefixed with "_" are intentional (e.g. v-model handlers, placeholder params).
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      // Existing `any` usages (~60) are not rewritten in the one-time baseline; new code should avoid them.
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
  ...pluginVue.configs['flat/essential'],
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
      },
    },
    rules: {
      // Legacy single-word components (Captcha, Breadcrumb, Sidebar) are kept; new components must be multi-word.
      'vue/multi-word-component-names': ['error', { ignores: ['Captcha', 'Breadcrumb', 'Sidebar'] }],
    },
  },
  {
    // shadcn-vue generated primitives keep their upstream names.
    files: ['src/components/ui/**/*.vue'],
    rules: {
      'vue/multi-word-component-names': 'off',
    },
  },
  {
    files: ['src/**/*.{ts,vue}'],
    plugins: { 'better-tailwindcss': betterTailwindcss },
    rules: {
      'better-tailwindcss/no-restricted-classes': [
        'error',
        {
          restrict: restrictedClasses,
          // Every variable is checked, not only `*Class`: the patterns match nothing but class names.
          selectors: [
            { kind: 'attribute', name: '^(?:v-bind:|:)?(?:.*-)?class$', match: classStrings },
            { kind: 'callee', name: '^(?:cn|clsx|cva|twMerge)$', match: classStrings },
            { kind: 'callee', name: '^computed$', match: returnedClassStrings },
            { kind: 'variable', name: '.*', match: [...classStrings, ...returnedClassStrings] },
          ],
        },
      ],
    },
  },
  {
    files: ['vite.config.ts', 'eslint.config.js'],
    languageOptions: {
      globals: globals.node,
    },
  },
)
