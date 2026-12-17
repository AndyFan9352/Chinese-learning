import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import LevelTabs from '../components/LevelTabs'
import MemoryBadge from '../components/MemoryBadge'
import PageHeader from '../components/PageHeader'
import { db } from '../db/db'

export default function Grammar() {
  const [level, setLevel] = useState(1)
  const points = useLiveQuery(() => db.grammar.where('hsk').equals(level).toArray(), [level])
  const cards = useLiveQuery(async () => new Map((await db.cards.where('itemType').equals('grammar').toArray()).map((c) => [c.itemId, c])), [])
  const sorted = points?.slice().sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.title.localeCompare(b.title))
  return (
    <>
      <PageHeader title="Ngữ pháp" sub="Điểm ngữ pháp cốt lõi theo cấp HSK" />
      <LevelTabs levels={[1, 2]} value={level} onChange={setLevel} />
      {!sorted ? null : sorted.length === 0 ? (
        <p className="card p-4 text-sm">Đang tải dữ liệu ngữ pháp…</p>
      ) : (
        <ul className="card overflow-hidden">
          {sorted.map((g, i) => (
            <li key={g.id} className="border-b border-stone-100 last:border-0 dark:border-slate-800">
              <Link to={`/grammar/${g.id}`} className="flex items-start gap-3 px-4 py-3 active:bg-stone-50 dark:active:bg-slate-800">
                <span className="mt-0.5 w-6 shrink-0 text-right text-sm text-stone-400">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{g.title}</span>
                  <span className="block truncate text-sm text-stone-500 dark:text-slate-400">{g.pattern}</span>
                </span>
                {cards?.get(g.id) && <MemoryBadge card={cards.get(g.id)} compact />}
                <span className="text-stone-300 dark:text-slate-600">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
