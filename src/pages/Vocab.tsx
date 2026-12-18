import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import LevelTabs from '../components/LevelTabs'
import PageHeader from '../components/PageHeader'
import WordRow from '../components/WordRow'
import { db } from '../db/db'
import { allTags } from '../db/edit'

const PAGE = 100
const LEVELS = [1, 2, 3, 4, 5]
type Sort = 'pinyin' | 'freq'

export default function Vocab() {
  const [params, setParams] = useSearchParams()
  const level = Number(params.get('level') ?? 1)
  const tag = params.get('tag')
  const [sort, setSort] = useState<Sort>('pinyin')
  const [shown, setShown] = useState(PAGE)
  const words = useLiveQuery(() => (tag ? db.words.where('tags').equals(tag).toArray() : level === 0 ? db.words.where('source').equals('user').toArray() : db.words.where('hsk').equals(level).toArray()), [level, tag])
  const cards = useLiveQuery(async () => new Map((await db.cards.where('itemType').equals('word').toArray()).map((c) => [c.itemId, c])), [])
  const tags = useLiveQuery(() => allTags('words'), [])
  const counts = useLiveQuery(async () => {
    const c: Record<number, number> = { 0: await db.words.where('source').equals('user').count() }
    for (const l of LEVELS) c[l] = await db.words.where('hsk').equals(l).count()
    return c
  }, [])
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
      <PageHeader title="Từ vựng" sub={tag ? "HSK 3.0 · cấp 1–5 và từ của bạn" : `${level === 0 ? "Từ của bạn" : `HSK ${level}`} · ${counts?.[level] ?? "…"} từ`} action={<Link to="/word/new" className="icon-btn text-2xl font-light" aria-label="Thêm từ">+</Link>} />
      <Link to="/search" className="card mb-3 flex items-center gap-2 px-4 py-3 text-stone-400">
        🔍 <span>Tìm chữ Hán, pinyin hoặc nghĩa…</span>
      </Link>
      {tag ? (
        <div className="mb-3 flex items-center justify-between rounded-full bg-white/50 px-4 py-2 text-sm ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
          <span>Thẻ: <b>#{tag}</b> ({words?.length ?? 0} từ)</span>
          <button className="text-red-600 dark:text-red-400" onClick={() => set({ tag: null })}>Bỏ lọc ✕</button>
        </div>
      ) : (
        <LevelTabs levels={[...LEVELS, 0]} value={level} onChange={(l) => set({ level: String(l) })} counts={counts} />
      )}
      <div className="mb-3 flex items-center gap-2 overflow-x-auto text-sm">
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
          className="chip shrink-0 bg-white/60 dark:bg-white/5"
          aria-label="Sắp xếp"
        >
          <option value="pinyin">A–Z pinyin</option>
          <option value="freq">Phổ biến nhất</option>
        </select>
        {tags?.map((t) => (
          <button
            key={t}
            onClick={() => set({ tag: tag === t ? null : t })}
            className={`chip shrink-0 ${tag === t ? 'chip-on' : ''}`}
          >
            #{t}
          </button>
        ))}
      </div>
      {!sorted ? null : sorted.length === 0 ? (
        level === 0 && !tag ? (
          <div className="card card-blush p-5 text-center">
            <p className="text-lg font-light">Chưa có từ nào của bạn</p>
            <p className="mt-1 text-sm font-light text-stone-600 dark:text-slate-300">Thêm từ từ sách, lớp học hoặc phim bạn xem. Từ của bạn được học trước từ HSK.</p>
            <Link to="/word/new" className="btn-dark mt-4 block py-3.5">+ Thêm từ</Link>
          </div>
        ) : (
          <p className="card p-4 text-sm">{tag ? 'Chưa có từ nào với thẻ này.' : 'Đang tải dữ liệu HSK… (cần mạng ở lần mở đầu tiên)'}</p>
        )
      ) : (
        <>
          <ul className="card overflow-hidden">
            {sorted.slice(0, shown).map((w) => <WordRow key={w.id} w={w} card={cards?.get(w.id)} />)}
          </ul>
          {shown < sorted.length && (
            <button className="mt-3 w-full btn-soft py-3.5 text-sm" onClick={() => setShown(shown + PAGE)}>
              Xem thêm ({sorted.length - shown} từ)
            </button>
          )}
        </>
      )}
    </>
  )
}
