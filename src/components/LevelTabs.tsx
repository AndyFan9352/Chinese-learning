export default function LevelTabs({ levels, value, onChange, counts }: {
  levels: number[]
  value: number
  onChange: (l: number) => void
  counts?: Record<number, number>
}) {
  return (
    <div className="mb-3 flex rounded-full bg-white/50 p-1 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
      {levels.map((l) => (
        <button
          key={l}
          onClick={() => onChange(l)}
          className={`flex-1 rounded-full py-2.5 text-sm ${value === l ? 'bg-stone-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-600 dark:text-slate-300'}`}
        >
          {l === 0 ? 'Của tôi' : `HSK ${l}`}
          {counts?.[l] !== undefined && <span className="ml-1 text-xs text-stone-400">({counts[l]})</span>}
        </button>
      ))}
    </div>
  )
}
