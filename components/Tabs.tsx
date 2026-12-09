'use client'

import { ReactNode, useCallback, useEffect, useRef, useState } from 'react'

interface Tab {
  id: string
  label: string
  content: ReactNode
}

interface TabsProps {
  tabs: Tab[]
  defaultTab?: string
  ariaLabel?: string
}

export function Tabs({ tabs, defaultTab, ariaLabel = '设置分类' }: TabsProps) {
  const [activeTab, setActiveTab] = useState(defaultTab || tabs[0]?.id)
  // 用 ref 持有最新 tabs，供挂载时 hash 恢复读取
  const tabsRef = useRef(tabs)
  tabsRef.current = tabs

  const activate = useCallback((id: string, focus = false) => {
    setActiveTab(id)
    history.replaceState(null, '', `#${id}`)
    if (focus) {
      document.getElementById(`settings-tab-${id}`)?.focus()
    }
  }, [])

  // 挂载时从 location.hash 恢复激活 tab
  useEffect(() => {
    const fromHash = window.location.hash.slice(1)
    if (fromHash && tabsRef.current.some((t) => t.id === fromHash)) {
      setActiveTab(fromHash)
    }
  }, [])

  // 方向键 ←/→ 循环、Home/End，Roving tabindex
  const onTabListKeyDown = (e: React.KeyboardEvent) => {
    const index = tabs.findIndex((t) => t.id === activeTab)
    let next: number | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % tabs.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    if (next === null) return
    e.preventDefault()
    activate(tabs[next].id, true)
  }

  const active = tabs.find((t) => t.id === activeTab) ?? tabs[0]

  return (
    <div className="md:grid md:grid-cols-[168px_minmax(0,1fr)] md:gap-12 lg:gap-16">
      {/* 手机：吸在顶栏（h-14）下方的横向下划线标签；桌面：左侧竖排、随页面吸顶。 */}
      <div className="sticky top-14 z-30 -mx-4 mb-6 bg-[var(--background)] px-4 sm:-mx-8 sm:px-8 md:top-12 md:mx-0 md:mb-0 md:self-start md:bg-transparent md:px-0">
        <div
          role="tablist"
          aria-label={ariaLabel}
          onKeyDown={onTabListKeyDown}
          className="flex gap-x-5 overflow-x-auto border-b border-[var(--editor-line)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-col md:gap-0.5 md:overflow-visible md:border-b-0"
        >
          {tabs.map((tab) => {
            const selected = tab.id === active?.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`settings-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`settings-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => activate(tab.id)}
                className={`-mb-px flex shrink-0 items-center gap-2.5 whitespace-nowrap border-b-2 py-3 text-sm transition-colors md:mb-0 md:min-h-9 md:border-b-0 md:py-1.5 md:text-left ${
                  selected
                    ? 'border-[var(--editor-ink)] font-semibold text-[var(--editor-ink)]'
                    : 'border-transparent text-[var(--stone-gray)] hover:text-[var(--editor-ink)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`hidden h-[5px] w-[5px] shrink-0 md:block ${selected ? 'bg-[var(--editor-accent)]' : 'bg-transparent'}`}
                />
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {active && (
        <div
          key={active.id}
          role="tabpanel"
          id={`settings-panel-${active.id}`}
          aria-labelledby={`settings-tab-${active.id}`}
          className="tab-panel-fade min-w-0 max-w-[820px]"
        >
          {active.content}
        </div>
      )}
    </div>
  )
}
