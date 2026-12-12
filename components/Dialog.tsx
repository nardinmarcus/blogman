'use client'

import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { X } from 'lucide-react'

const DialogTitleContext = createContext<string | undefined>(undefined)

const SIZE_CLASS = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-5xl',
} as const

interface DialogProps {
  open: boolean
  onClose: () => void
  /** When false, Escape and backdrop clicks are ignored (e.g. while submitting or for a forced choice). */
  dismissible?: boolean
  size?: keyof typeof SIZE_CLASS
  placement?: 'center' | 'top' | 'left'
  /** Accessible name for dialogs without a visible DialogTitle. */
  label?: string
  /** Focused after opening; otherwise the browser focuses the first focusable descendant. */
  initialFocusRef?: RefObject<HTMLElement | null>
  className?: string
  children: ReactNode
}

/**
 * The one modal shell. Built on the native `<dialog>` + `showModal()`, so it
 * renders in the top layer (no z-index ladder), makes the rest of the page
 * inert, and returns focus to the opener on close.
 */
export function Dialog({
  open,
  onClose,
  dismissible = true,
  size = 'sm',
  placement = 'center',
  label,
  initialFocusRef,
  className = '',
  children,
}: DialogProps) {
  if (!open) return null
  return (
    <OpenDialog
      onClose={onClose}
      dismissible={dismissible}
      size={size}
      placement={placement}
      label={label}
      initialFocusRef={initialFocusRef}
      className={className}
    >
      {children}
    </OpenDialog>
  )
}

function OpenDialog({
  onClose,
  dismissible,
  size,
  placement,
  label,
  initialFocusRef,
  className,
  children,
}: Required<Omit<DialogProps, 'open' | 'initialFocusRef' | 'label'>> & Pick<DialogProps, 'initialFocusRef' | 'label'>) {
  const ref = useRef<HTMLDialogElement>(null)
  const pointerDownOnBackdrop = useRef(false)
  const titleId = useId()
  const latest = useRef({ onClose, dismissible, initialFocusRef })
  useEffect(() => {
    latest.current = { onClose, dismissible, initialFocusRef }
  })

  // Layout effect: its unmount cleanup runs before React detaches the node,
  // so close() still restores focus to the opener.
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal()
    } else {
      dialog.setAttribute('open', '')
    }
    latest.current.initialFocusRef?.current?.focus()

    // A close the browser forces past `cancel` (e.g. repeated Escape without
    // user activation) must not leave React thinking the dialog is open.
    const handleNativeClose = () => {
      // `close` is dispatched asynchronously: when React re-runs this effect
      // (StrictMode, reconnected effects) the cleanup's close() lands after
      // the dialog has already been reopened, and must be ignored.
      if (!dialog.isConnected || dialog.open) return
      if (latest.current.dismissible) latest.current.onClose()
      else if (typeof dialog.showModal === 'function') dialog.showModal()
    }
    dialog.addEventListener('close', handleNativeClose)
    return () => {
      dialog.removeEventListener('close', handleNativeClose)
      if (dialog.open && typeof dialog.close === 'function') dialog.close()
    }
  }, [])

  const requestClose = () => {
    if (latest.current.dismissible) latest.current.onClose()
  }

  const placementClass =
    placement === 'left'
      ? 'items-stretch justify-start p-0 sm:p-0'
      : placement === 'top'
        ? 'items-start justify-center p-3 pt-[12vh] sm:p-4 sm:pt-[18vh]'
        : 'items-center justify-center p-3 sm:p-4'

  const panelChromeClass =
    placement === 'left'
      ? 'h-full w-64 max-w-[80vw] rounded-none border-r border-[var(--editor-line)] bg-[var(--editor-panel)] shadow-[0_24px_64px_rgba(0,0,0,0.22)]'
      : `w-full ${SIZE_CLASS[size]} rounded-2xl border border-[var(--editor-line)] bg-[var(--editor-panel)] shadow-[0_24px_64px_rgba(0,0,0,0.22)]`

  return (
    <dialog
      ref={ref}
      aria-label={label}
      aria-labelledby={label ? undefined : titleId}
      data-app-dialog=""
      data-placement={placement}
      className={`app-dialog fixed inset-0 m-0 border-0 h-full max-h-none w-full max-w-none overflow-y-auto bg-transparent text-[var(--editor-ink)] backdrop:bg-black/45 open:flex ${placementClass}`}
      onCancel={(event) => {
        event.preventDefault()
        requestClose()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return
        // Handle Escape here (not only via `cancel`) so outer dialogs and
        // document-level shortcut handlers never see it.
        event.preventDefault()
        event.stopPropagation()
        requestClose()
      }}
      onPointerDown={(event) => {
        pointerDownOnBackdrop.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        // Require press and release on the backdrop so a text selection that
        // ends outside the panel does not dismiss it.
        if (event.target === event.currentTarget && pointerDownOnBackdrop.current) requestClose()
        pointerDownOnBackdrop.current = false
      }}
    >
      <DialogTitleContext.Provider value={titleId}>
        <div
          className={`app-dialog-panel relative ${panelChromeClass} ${className}`}
        >
          {children}
        </div>
      </DialogTitleContext.Provider>
    </dialog>
  )
}

export function DialogTitle({ className = '', children }: { className?: string; children: ReactNode }) {
  const id = useContext(DialogTitleContext)
  return (
    <h2 id={id} className={className || 'text-lg font-semibold text-[var(--editor-ink)]'}>
      {children}
    </h2>
  )
}

interface DialogHeaderProps {
  title: ReactNode
  description?: ReactNode
  onClose?: () => void
  closeDisabled?: boolean
  action?: ReactNode
  bordered?: boolean
}

export function DialogHeader({ title, description, onClose, closeDisabled, action, bordered }: DialogHeaderProps) {
  return (
    <div
      className={`flex items-start justify-between gap-4 ${
        bordered ? 'border-b border-[var(--editor-line)] px-5 py-4' : 'px-6 pb-4 pt-6'
      }`}
    >
      <div className="min-w-0">
        <DialogTitle>{title}</DialogTitle>
        {description && <div className="mt-1 text-sm text-[var(--editor-muted)]">{description}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {action}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            className="-mr-1.5 -mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--editor-muted)] transition-colors hover:bg-[var(--editor-soft)] hover:text-[var(--editor-ink)] disabled:opacity-50"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  )
}
