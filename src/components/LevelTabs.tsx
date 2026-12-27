export default function LevelTabs({ levels, value, onChange, counts }: {
  levels: number[]
  value: number
  onChange: (l: number) => void
  counts?: Record<number, number>
}) {
  const many = levels.length > 6
  return (
    <div className="mb-3 flex overflow-x-auto rounded-full bg-white/50 p-1 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
      {levels.map((l) => (
        <button
          key={l}
          onClick={() => onChange(l)}
          className={`${many ? 'flex-auto px-3' : 'min-w-0 flex-1'} whitespace-nowrap rounded-full py-2.5 ${levels.length > 3 ? `${many ? '' : 'px-1'} text-[13px]` : 'text-sm'} ${value === l ? 'bg-stone-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-600 dark:text-slate-300'}`}
        >
          {l === 0 ? 'Của tôi' : `HSK ${l}`}
          {levels.length <= 3 && counts?.[l] !== undefined && <span className="ml-1 text-xs text-stone-400">({counts[l]})</span>}
        </button>
      ))}
    </div>
  )
}
