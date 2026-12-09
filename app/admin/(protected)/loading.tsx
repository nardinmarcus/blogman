/**
 * Admin route-switch skeleton. The protected pages are dynamic (D1 reads on
 * every request); without a loading boundary a sidebar click showed nothing
 * until the server finished. With it, the sidebar stays and the content area
 * switches to this skeleton at once, and Next can prefetch down to here.
 */
export default function AdminLoading() {
  const bar = 'rounded-sm bg-[var(--editor-soft)]'
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="animate-pulse motion-reduce:animate-none">
      <span className="sr-only">正在加载…</span>
      <div className="mb-8 md:mb-10 border-b border-[var(--workbench-rule-strong)] pb-6 md:pb-7 space-y-3">
        <div className={`${bar} h-3 w-32`} />
        <div className={`${bar} h-8 md:h-10 w-64 max-w-full`} />
        <div className={`${bar} h-4 w-80 max-w-full`} />
      </div>
      <div className="divide-y divide-[var(--editor-line)]">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 py-4">
            <div className={`${bar} h-4 flex-1 max-w-md`} />
            <div className={`${bar} h-3 w-20`} />
          </div>
        ))}
      </div>
    </div>
  )
}
