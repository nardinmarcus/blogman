'use client'

import { useState, useRef, useCallback } from 'react'
import { Dialog, DialogTitle } from './Dialog'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'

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
        <Input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder ?? '请输入链接'}
        />
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleCancel}
          >
            取消
          </Button>
          <Button
            variant="primary"
            size="sm"
            type="submit"
            disabled={!value.trim()}
          >
            确认
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
