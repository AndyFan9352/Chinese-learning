import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import LevelTabs from '../components/LevelTabs'
import PageHeader from '../components/PageHeader'
import SavedLink from '../components/SavedLink'
import WordRow from '../components/WordRow'
import { useBookmarks } from '../db/bookmarks'
import { db } from '../db/db'
import { allTags } from '../db/edit'
import { learnNow, LEARN_NOW_COUNT } from '../db/review'

const PAGE = 100
const LEVELS = [1, 2, 3, 4, 5]
type Sort = 'pinyin' | 'freq' | 'recent'

export default function Vocab() {
  const [params, setParams] = useSearchParams()
  const level = Number(params.get('level') ?? 1)
  const tag = params.get('tag')
  const learnt = params.get('status') === 'learnt'
  const notLearnt = params.get('status') === 'new'
  const nav = useNavigate()
  const saved = useBookmarks('word')
  const [pickedSort, setSort] = useState<Sort | null>(null)
  const sort: Sort = pickedSort ?? (learnt ? 'recent' : notLearnt ? 'freq' : 'pinyin')
  const [shown, setShown] = useState(PAGE)
  const learntIds = useLiveQuery(async () => (await db.cards.where('state').above(0).filter((c) => c.itemType === 'word').toArray()).map((c) => c.itemId), [])
  const all = useLiveQuery(() => (tag ? db.words.where('tags').equals(tag).toArray() : level === 0 ? db.words.where('source').equals('user').toArray() : db.words.where('hsk').equals(level).toArray()), [level, tag])
  const cards = useLiveQuery(async () => new Map((await db.cards.where('itemType').equals('word').toArray()).map((c) => [c.itemId, c])), [])
  const tags = useLiveQuery(() => allTags('words'), [])
  const counts = useLiveQuery(async () => {
    const c: Record<number, number> = { 0: await db.words.where('source').equals('user').count() }
    for (const l of LEVELS) c[l] = await db.words.where('hsk').equals(l).count()
    return c
  }, [])
  const learntWords = useLiveQuery(async () => (learnt && learntIds ? (await db.words.bulkGet(learntIds)).filter((w) => !!w) : undefined), [learnt, learntIds])
  const learntSet = useMemo(() => new Set(learntIds ?? []), [learntIds])
  const words = learnt ? learntWords?.filter((w) => !tag || w!.tags?.includes(tag)) as typeof all : notLearnt ? (learntIds ? all?.filter((w) => !learntSet.has(w.id)) : undefined) : all
  const sorted = useMemo(
    () => words?.slice().sort((a, b) =>
      (sort === 'freq' ? (b.freq ?? 0) - (a.freq ?? 0) : sort === 'recent' ? (cards?.get(b.id)?.last_review ?? 0) - (cards?.get(a.id)?.last_review ?? 0) : 0) || a.pinyin.localeCompare(b.pinyin, 'vi')),
    [words, sort, cards],
  )
  const byLevel = learnt && words ? [1, 2, 3, 4, 5, 0].map((l) => [l, words.filter((w) => (w.source === 'user' ? 0 : w.hsk) === l).length] as const).filter(([, n]) => n) : []
  const set = (p: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(p)) if (v === null) next.delete(k); else next.set(k, v)
    setParams(next, { replace: true })
    setShown(PAGE)
  }

  return (
    <>
      <PageHeader title="Từ vựng" sub={learnt ? `Đã học ${learntIds?.length ?? '…'} từ` : notLearnt && !tag ? `${level === 0 ? 'Từ của bạn' : `HSK ${level}`} · chưa học ${words?.length ?? '…'} / ${counts?.[level] ?? '…'} từ` : tag ? "HSK 3.0 · cấp 1–5 và từ của bạn" : `${level === 0 ? "Từ của bạn" : `HSK ${level}`} · ${counts?.[level] ?? "…"} từ`} action={<span className="flex gap-2"><SavedLink type="word" /><Link to="/word/new" className="icon-btn text-2xl font-light" aria-label="Thêm từ">+</Link></span>} />
      <Link to="/search" className="card mb-3 flex items-center gap-2 px-4 py-3 text-stone-400">
        🔍 <span>Tìm chữ Hán, pinyin hoặc nghĩa…</span>
      </Link>
      {learnt ? (
        <div className="mb-3 rounded-3xl bg-white/50 px-4 py-2.5 text-sm ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
          <div className="flex items-center justify-between">
            <span>✓ Từ đã học{tag && <> · <b>#{tag}</b></>} ({words?.length ?? 0} từ)</span>
            <button className="text-red-600 dark:text-red-400" onClick={() => set({ status: null, tag: null })}>Bỏ lọc ✕</button>
          </div>
          {byLevel.length > 0 && (
            <p className="mt-0.5 text-xs font-light text-stone-500 dark:text-slate-400">
              {byLevel.map(([l, n]) => `${l === 0 ? 'Của tôi' : `HSK ${l}`}: ${n}`).join(' · ')}
            </p>
          )}
        </div>
      ) : tag ? (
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
          <option value="recent">Ôn gần đây</option>
        </select>
        <button
          onClick={() => set({ status: learnt ? null : 'learnt' })}
          className={`chip shrink-0 ${learnt ? 'chip-on' : ''}`}
        >
          ✓ Đã học{learntIds ? ` · ${learntIds.length}` : ''}
        </button>
        <button
          onClick={() => set({ status: notLearnt ? null : 'new' })}
          className={`chip shrink-0 ${notLearnt ? 'chip-on' : ''}`}
        >
          ○ Chưa học
        </button>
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
      {notLearnt && sorted && sorted.length > 0 && (
        <div className="card card-blush mb-3 flex items-center gap-3 p-3 pl-4">
          <span className="min-w-0 flex-1 text-sm font-light text-stone-700 dark:text-slate-200">
            Học ngay {Math.min(LEARN_NOW_COUNT, sorted.length)} từ đầu danh sách này{sort === 'freq' ? ' (phổ biến nhất trước)' : ''}.
          </span>
          <button
            className="btn-dark shrink-0 px-5 py-2.5 text-sm"
            onClick={async () => { await learnNow(sorted.slice(0, LEARN_NOW_COUNT).map((w) => w.id)); nav('/review?go=1') }}
          >
            Học ngay
          </button>
        </div>
      )}
      {!sorted ? null : sorted.length === 0 ? (
        notLearnt ? (
          <p className="card p-4 text-sm">Bạn đã học hết từ trong mục này. 🎉</p>
        ) : learnt ? (
          <p className="card p-4 text-sm">Chưa có từ nào đã học. Bắt đầu ôn tập để học từ mới nhé.</p>
        ) : level === 0 && !tag ? (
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
            {sorted.slice(0, shown).map((w) => <WordRow key={w.id} w={w} card={cards?.get(w.id)} saved={saved.has(w.id)} />)}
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
