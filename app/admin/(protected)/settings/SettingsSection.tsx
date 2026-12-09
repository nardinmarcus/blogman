import { ReactNode } from 'react'

interface SettingsSectionProps {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}

export function SettingsSection({ title, description, action, children }: SettingsSectionProps) {
  return (
    <section className="pb-2">
      <div className="mb-5 flex items-end justify-between gap-4 border-b border-[var(--workbench-rule-strong)] pb-3">
        <div>
          <h2
            className="text-[17px] font-bold text-[var(--editor-ink)]"
            style={{ fontFamily: 'var(--workbench-serif)' }}
          >
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-[13px] text-[var(--stone-gray)]">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
