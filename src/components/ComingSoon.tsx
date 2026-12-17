export default function ComingSoon({ phase, items }: { phase: number; items: string[] }) {
  return (
    <div className="card p-4">
      <p className="text-sm font-semibold text-stone-500 dark:text-slate-400">Sẽ có ở giai đoạn {phase}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        {items.map((i) => <li key={i}>{i}</li>)}
      </ul>
    </div>
  )
}
