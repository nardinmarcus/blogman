'use client'

import { useEffect, useRef, useState } from 'react'
import { Dialog, DialogHeader } from './Dialog'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm?: () => void | boolean | Promise<void | boolean>
  title: string
  description?: string
  confirmText?: string
  cancelText?: string
  type?: 'danger' | 'warning' | 'info'
  closeOnConfirm?: boolean
}

export function Modal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = '确认',
  cancelText = '取消',
  type = 'info',
  closeOnConfirm = true,
}: ModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) {
      setSubmitting(false)
    }
  }, [isOpen])

  const buttonColor = {
    danger: 'bg-danger hover:brightness-95 text-on-status',
    warning: 'bg-warning hover:brightness-95 text-on-status',
    info: 'bg-[var(--editor-accent)] hover:brightness-105 text-[var(--editor-accent-ink)]',
  }[type]

  const handleConfirm = async () => {
    if (!onConfirm || submitting) return

    setSubmitting(true)
    try {
      const result = await onConfirm()
      if (result !== false && closeOnConfirm) {
        onClose()
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      dismissible={!submitting}
      // Destructive confirmations start on the safe choice.
      initialFocusRef={onConfirm && type === 'info' ? confirmRef : cancelRef}
    >
      <DialogHeader title={title} onClose={onClose} closeDisabled={submitting} />

      {description && (
        <div className="px-6 pb-6">
          <p className="text-sm text-[var(--editor-muted)]">
            {description}
          </p>
        </div>
      )}

      <div className="flex items-center justify-end gap-3 px-6 pb-5">
        <button
          ref={cancelRef}
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="rounded-lg px-4 py-2 text-sm font-medium text-[var(--editor-muted)] transition-colors hover:bg-[var(--editor-soft)] hover:text-[var(--editor-ink)]"
        >
          {cancelText}
        </button>
        {onConfirm && (
          <button
            ref={confirmRef}
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${buttonColor}`}
          >
            {submitting ? '处理中…' : confirmText}
          </button>
        )}
      </div>
    </Dialog>
  )
}
