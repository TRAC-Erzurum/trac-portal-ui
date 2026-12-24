/**
 * Tones: the shared color vocabulary of status UI (StatusBadge, AlertBanner, status dots).
 * Which domain status gets which tone is defined in `status-tones.ts`.
 */
export type Tone = 'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'high' | 'danger'

export const TONES: readonly Tone[] = [
  'neutral',
  'primary',
  'info',
  'success',
  'warning',
  'high',
  'danger',
]

/** Tinted background + readable text, for badges and chips. */
export const TONE_BADGE_CLASS: Readonly<Record<Tone, string>> = {
  neutral: 'bg-muted text-muted-foreground',
  primary: 'bg-primary/10 text-primary',
  info: 'border border-info/30 bg-info/15 text-info-strong',
  success: 'border border-success/30 bg-success/15 text-success-strong',
  warning: 'border border-warning/30 bg-warning/15 text-warning-strong',
  high: 'border border-severity-high/30 bg-severity-high/15 text-severity-high-strong',
  danger: 'border border-destructive/30 bg-destructive/15 text-destructive-strong',
}

/** Solid fill, for status dots and similar marks. */
export const TONE_DOT_CLASS: Readonly<Record<Tone, string>> = {
  neutral: 'bg-muted-foreground',
  primary: 'bg-primary',
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  high: 'bg-severity-high',
  danger: 'bg-destructive',
}

/** Ring color, for a selected option. Combine with `ring-2`. */
export const TONE_RING_CLASS: Readonly<Record<Tone, string>> = {
  neutral: 'ring-border',
  primary: 'ring-primary',
  info: 'ring-info',
  success: 'ring-success',
  warning: 'ring-warning',
  high: 'ring-severity-high',
  danger: 'ring-destructive',
}

/** Text or icon color on the page background or on a tint of the same tone. */
export const TONE_TEXT_CLASS: Readonly<Record<Tone, string>> = {
  neutral: 'text-muted-foreground',
  primary: 'text-primary',
  info: 'text-info-strong',
  success: 'text-success-strong',
  warning: 'text-warning-strong',
  high: 'text-severity-high-strong',
  danger: 'text-destructive-strong',
}

/** Border + light tint + readable text, for banners and callouts. */
export const TONE_ALERT_CLASS: Readonly<Record<Tone, string>> = {
  neutral: 'border-border bg-muted text-foreground',
  primary: 'border-primary/30 bg-primary/15 text-foreground',
  info: 'border-info/30 bg-info/15 text-info-strong',
  success: 'border-success/30 bg-success/15 text-success-strong',
  warning: 'border-warning/30 bg-warning/15 text-warning-strong',
  high: 'border-severity-high/30 bg-severity-high/15 text-severity-high-strong',
  danger: 'border-destructive/30 bg-destructive/15 text-destructive-strong',
}
