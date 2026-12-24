import type { VariantProps } from "class-variance-authority"
import { cva } from "class-variance-authority"

export { default as Button } from "./Button.vue"

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-heading text-sm font-semibold tracking-wide transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:ring-destructive/20 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        "default":
          "border border-key-edge bg-primary text-primary-foreground shadow-key inset-shadow-2xs inset-shadow-white/14 disabled:inset-shadow-none hover:bg-primary/90 active:translate-y-0.5 active:shadow-none disabled:shadow-none",
        "outline":
          "border border-outline-edge bg-card shadow-key-outline hover:bg-accent hover:text-accent-foreground active:translate-y-0.5 active:shadow-none disabled:shadow-none",
        "ghost":
          "hover:bg-accent hover:text-accent-foreground",
        "destructive":
          "border border-destructive/50 bg-card text-destructive-strong shadow-key-outline hover:bg-destructive/10 hover:border-destructive/70 active:translate-y-0.5 active:shadow-none disabled:shadow-none",
        "destructive-solid":
          "border border-destructive-edge bg-destructive-solid text-destructive-foreground shadow-key-destructive inset-shadow-2xs inset-shadow-white/14 disabled:inset-shadow-none hover:bg-destructive-solid/90 active:translate-y-0.5 active:shadow-none disabled:shadow-none",
        "link": "text-primary underline-offset-4 hover:underline",
        // Controls drawn over content: white on the image viewer, raised on a carousel.
        "overlay": "text-white hover:bg-white/20 hover:text-white focus-visible:outline-white/60",
        "floating": "rounded-full border bg-background/90 shadow-md hover:bg-accent hover:text-accent-foreground",
      },
      size: {
        "default": "h-9 px-4 py-2 has-[>svg]:px-3",
        "sm": "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
        "lg": "h-10 rounded-md px-6 has-[>svg]:px-4",
        "icon": "size-9",
        "icon-xs": "size-6",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    compoundVariants: [
      // A link reads as inline text: no box, whatever the size.
      { variant: "link", class: "h-auto p-0 has-[>svg]:px-0" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)
export type ButtonVariants = VariantProps<typeof buttonVariants>
