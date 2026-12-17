export default function PageHeader({ title, sub, eyebrow }: { title: string; sub?: string; eyebrow?: string }) {
  return (
    <header className="pb-5 pt-6">
      {eyebrow && <p className="mb-1 text-base font-light text-stone-500 dark:text-slate-400">{eyebrow}</p>}
      <h1 className="text-[40px] font-light leading-[1.05] tracking-tight">{title}</h1>
      {sub && <p className="mt-2 text-sm font-light text-stone-500 dark:text-slate-400">{sub}</p>}
    </header>
  )
}
