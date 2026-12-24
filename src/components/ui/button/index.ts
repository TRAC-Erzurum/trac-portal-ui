import type { VariantProps } from "class-variance-authority"
import { cva } from "class-variance-authority"

export { default as Button } from "./Button.vue"

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        "default":
          "bg-primary text-primary-foreground hover:bg-primary/90",
        "outline":
          "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        "ghost":
          "hover:bg-accent hover:text-accent-foreground",
        "destructive":
          "border border-destructive/50 bg-background text-destructive hover:bg-destructive/10 hover:border-destructive/70 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40",
        "destructive-solid":
          "bg-destructive-solid text-destructive-foreground hover:bg-destructive-solid/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40",
        "link": "text-primary underline-offset-4 hover:underline",
        // Controls drawn over content: white on the image viewer, raised on a carousel.
        "overlay": "text-white hover:bg-white/20 hover:text-white focus-visible:ring-white/60",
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
