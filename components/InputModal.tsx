'use client'

import { useState, useRef, useCallback } from 'react'
import { Dialog, DialogTitle } from './Dialog'

interface InputModalProps {
  open: boolean
  title: string
  placeholder?: string
  onConfirm: (value: string) => void
  onCancel: () => void
}

export function InputModal({ open, title, placeholder, onConfirm, onCancel }: InputModalProps) {
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim()
    if (trimmed) {
      setValue('')
      onConfirm(trimmed)
    }
  }, [value, onConfirm])

  const handleCancel = useCallback(() => {
    setValue('')
    onCancel()
  }, [onCancel])

  return (
    <Dialog open={open} onClose={handleCancel} initialFocusRef={inputRef} className="p-5">
      <div className="mb-3">
        <DialogTitle className="text-sm font-semibold text-[var(--editor-ink)]">{title}</DialogTitle>
      </div>
      <form
        onSubmit={(e) => { e.preventDefault(); handleSubmit() }}
        className="flex flex-col gap-3"
      >
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder ?? '请输入链接'}
          className="w-full rounded-lg border border-[var(--editor-line)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--editor-ink)] outline-none focus:border-[var(--editor-accent)] focus:ring-2 focus:ring-[var(--editor-accent)]/20 transition"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={handleCancel}
            className="px-3 py-1.5 text-sm rounded-md border border-[var(--editor-line)] text-[var(--editor-ink)] hover:bg-[var(--editor-soft)] transition"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={!value.trim()}
            className="px-3 py-1.5 text-sm rounded-md bg-[var(--editor-accent)] text-[var(--editor-accent-ink)] hover:opacity-90 transition disabled:opacity-50"
          >
            确认
          </button>
        </div>
      </form>
    </Dialog>
  )
}
