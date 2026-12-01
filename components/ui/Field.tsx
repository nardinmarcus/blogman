import type { ComponentProps } from 'react'

/** The one text-field look: page-coloured well on a panel, accent border on focus. */
export const FIELD_CLASS =
  'w-full rounded-lg border border-[var(--editor-line)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--editor-ink)] outline-none transition placeholder:text-[var(--stone-gray)] focus:border-[var(--editor-accent)] disabled:cursor-not-allowed disabled:opacity-60'

function fieldClass(className?: string) {
  return className ? `${FIELD_CLASS} ${className}` : FIELD_CLASS
}

/** `className` is for layout and text extras (e.g. `font-mono`, `resize-y`), not for restyling the field. */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={fieldClass(className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={fieldClass(className)} {...props} />
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={fieldClass(className)} {...props} />
}
