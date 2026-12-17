export default function LevelTabs({ levels, value, onChange, counts }: {
  levels: number[]
  value: number
  onChange: (l: number) => void
  counts?: Record<number, number>
}) {
  return (
    <div className="mb-3 flex rounded-xl bg-stone-100 p-1 dark:bg-slate-800">
      {levels.map((l) => (
        <button
          key={l}
          onClick={() => onChange(l)}
          className={`flex-1 rounded-lg py-2 text-sm ${value === l ? 'bg-white font-semibold shadow dark:bg-slate-700' : 'text-stone-500 dark:text-slate-400'}`}
        >
          HSK {l}
          {counts?.[l] !== undefined && <span className="ml-1 text-xs text-stone-400">({counts[l]})</span>}
        </button>
      ))}
    </div>
  )
}
