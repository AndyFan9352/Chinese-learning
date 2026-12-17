import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import LevelTabs from '../components/LevelTabs'
import PageHeader from '../components/PageHeader'
import WordRow from '../components/WordRow'
import { db } from '../db/db'

const PAGE = 100
type Sort = 'pinyin' | 'freq'

export default function Vocab() {
  const [params, setParams] = useSearchParams()
  const level = Number(params.get('level') ?? 1)
  const tag = params.get('tag')
  const [sort, setSort] = useState<Sort>('pinyin')
  const [shown, setShown] = useState(PAGE)
  const words = useLiveQuery(() => (tag ? db.words.where('tags').equals(tag).toArray() : db.words.where('hsk').equals(level).toArray()), [level, tag])
  const cards = useLiveQuery(async () => new Map((await db.cards.where('itemType').equals('word').toArray()).map((c) => [c.itemId, c])), [])
  const tags = useLiveQuery(async () => (await db.words.orderBy('tags').uniqueKeys()).map(String).sort(), [])
  const counts = useLiveQuery(async () => ({
    1: await db.words.where('hsk').equals(1).count(),
    2: await db.words.where('hsk').equals(2).count(),
  }), [])
  const sorted = useMemo(
    () => words?.slice().sort((a, b) => (sort === 'freq' ? (b.freq ?? 0) - (a.freq ?? 0) : 0) || a.pinyin.localeCompare(b.pinyin, 'vi')),
    [words, sort],
  )
  const set = (p: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(p)) if (v === null) next.delete(k); else next.set(k, v)
    setParams(next, { replace: true })
    setShown(PAGE)
  }

  return (
    <>
      <PageHeader title="Từ vựng" sub="HSK 3.0 · cấp 1–2" />
      <Link to="/search" className="card mb-3 flex items-center gap-2 px-4 py-3 text-stone-400">
        🔍 <span>Tìm chữ Hán, pinyin hoặc nghĩa…</span>
      </Link>
      {tag ? (
        <div className="mb-3 flex items-center justify-between rounded-xl bg-stone-100 px-3 py-2 text-sm dark:bg-slate-800">
          <span>Thẻ: <b>#{tag}</b> ({words?.length ?? 0} từ)</span>
          <button className="text-red-600 dark:text-red-400" onClick={() => set({ tag: null })}>Bỏ lọc ✕</button>
        </div>
      ) : (
        <LevelTabs levels={[1, 2]} value={level} onChange={(l) => set({ level: String(l) })} counts={counts} />
      )}
      <div className="mb-3 flex items-center gap-2 overflow-x-auto text-sm">
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
          className="rounded-lg bg-stone-100 px-2 py-1.5 dark:bg-slate-800"
          aria-label="Sắp xếp"
        >
          <option value="pinyin">A–Z pinyin</option>
          <option value="freq">Phổ biến nhất</option>
        </select>
        {tags?.map((t) => (
          <button
            key={t}
            onClick={() => set({ tag: tag === t ? null : t })}
            className={`shrink-0 rounded-full px-2.5 py-1 ${tag === t ? 'bg-red-600 text-white' : 'bg-stone-100 dark:bg-slate-800'}`}
          >
            #{t}
          </button>
        ))}
      </div>
      {!sorted ? null : sorted.length === 0 ? (
        <p className="card p-4 text-sm">{tag ? 'Chưa có từ nào với thẻ này.' : 'Đang tải dữ liệu HSK… (cần mạng ở lần mở đầu tiên)'}</p>
      ) : (
        <>
          <ul className="card overflow-hidden">
            {sorted.slice(0, shown).map((w) => <WordRow key={w.id} w={w} card={cards?.get(w.id)} />)}
          </ul>
          {shown < sorted.length && (
            <button className="mt-3 w-full rounded-xl bg-stone-100 py-3 text-sm font-semibold dark:bg-slate-800" onClick={() => setShown(shown + PAGE)}>
              Xem thêm ({sorted.length - shown} từ)
            </button>
          )}
        </>
      )}
    </>
  )
}
