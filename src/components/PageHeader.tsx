export default function PageHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="pb-3 pt-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      {sub && <p className="text-sm text-stone-500 dark:text-slate-400">{sub}</p>}
    </header>
  )
}
