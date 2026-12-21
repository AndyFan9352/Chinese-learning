import { useState, type ReactNode } from 'react'

/** Settings group: one compact row (icon, title, one-line summary) that opens to show its controls. */
export default function Fold({ icon, title, summary, tone = '', open: initial = false, children }: {
  icon: ReactNode
  title: string
  summary?: ReactNode
  tone?: string
  open?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(initial)
  return (
    <div className={`card ${tone}`}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/70 text-base ring-1 ring-white dark:bg-white/10 dark:ring-white/10">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          {summary && <span className="block truncate text-xs font-light text-stone-500 dark:text-slate-400">{summary}</span>}
        </span>
        <span className={`text-xl leading-none text-stone-400 transition-transform ${open ? 'rotate-90' : ''}`}>›</span>
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  )
}
