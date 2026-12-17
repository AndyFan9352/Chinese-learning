import type { ReactNode } from 'react'

export default function PageHeader({ title, sub, eyebrow, action }: { title: string; sub?: string; eyebrow?: string; action?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 pb-5 pt-6">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-base font-light text-stone-500 dark:text-slate-400">{eyebrow}</p>}
        <h1 className="text-[40px] font-light leading-[1.05] tracking-tight">{title}</h1>
        {sub && <p className="mt-2 text-sm font-light text-stone-500 dark:text-slate-400">{sub}</p>}
      </div>
      {action && <div className="shrink-0 pb-1">{action}</div>}
    </header>
  )
}
