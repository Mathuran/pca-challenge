import { cva } from 'class-variance-authority'

export const buttonVariants = cva(
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold disabled:cursor-default disabled:opacity-60',
  {
    variants: {
      variant: {
        primary: 'border-primary bg-primary text-white hover:bg-primary-strong',
        secondary: 'border-control bg-surface text-ink hover:bg-page',
      },
    },
    defaultVariants: { variant: 'secondary' },
  },
)
