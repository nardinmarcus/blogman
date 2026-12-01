import type { ComponentProps } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const BASE =
  'inline-flex items-center justify-center gap-1.5 rounded-lg text-sm transition disabled:cursor-not-allowed disabled:opacity-50'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-[var(--editor-accent)] font-semibold text-[var(--editor-accent-ink)] hover:brightness-105',
  secondary: 'border border-[var(--editor-line)] font-medium text-[var(--editor-ink)] hover:bg-[var(--editor-soft)]',
  ghost: 'font-medium text-[var(--editor-muted)] hover:bg-[var(--editor-soft)] hover:text-[var(--editor-ink)]',
  danger: 'bg-danger font-semibold text-on-status hover:brightness-95',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5',
  md: 'px-4 py-2',
  lg: 'px-4 py-2.5',
}

interface ButtonStyle {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Layout only (width, margin, flex). Do not override padding, colour or radius. */
  className?: string
}

/** Button styling for elements that are not a `<button>`, e.g. a `Link`. */
export function buttonClass({ variant = 'secondary', size = 'md', className = '' }: ButtonStyle = {}): string {
  return [BASE, VARIANTS[variant], SIZES[size], className].filter(Boolean).join(' ')
}

type ButtonProps = Omit<ComponentProps<'button'>, 'className'> & ButtonStyle

export function Button({ variant, size, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props} />
}
