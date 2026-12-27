export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-hover',
  secondary: 'border border-control bg-surface text-foreground hover:bg-slate-100',
  danger: 'bg-danger text-white hover:bg-danger-hover',
  ghost: 'text-primary hover:bg-primary-soft',
}

export function buttonClass(variant: ButtonVariant = 'primary') {
  return `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed ${VARIANTS[variant]}`
}
