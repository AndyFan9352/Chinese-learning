import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import BookmarkButton, { BookmarkIcon } from '../components/BookmarkButton'
import PageHeader from '../components/PageHeader'
import { BackButton } from '../components/PageStack'
import WordRow from '../components/WordRow'
import { db } from '../db/db'
import { DRILL_PATH, loadDrills } from '../db/drills'
import { loadSpeaking } from '../db/speaking'
import { loadStories, storyName } from '../db/stories'
import type { BookmarkType, SrsCard, Word } from '../db/types'

const GROUPS: { type: BookmarkType; label: string }[] = [
  { type: 'word', label: 'Từ vựng' },
  { type: 'grammar', label: 'Ngữ pháp' },
  { type: 'reading', label: 'Bài đọc' },
  { type: 'listen', label: 'Nghe chép' },
  { type: 'speak', label: 'Nói' },
  { type: 'cloze', label: 'Điền từ' },
  { type: 'story', label: 'Câu chuyện' },
]

interface Lesson { id: string; to: string; title: string; sub: string; hsk?: number }
interface Saved { words: { w: Word; card?: SrsCard }[]; lessons: Record<Exclude<BookmarkType, 'word'>, Lesson[]> }

/** Everything the user saved that still exists, newest first. */
async function loadSaved(): Promise<Saved> {
  const rows = (await db.bookmarks.toArray()).filter((b) => b.on).sort((a, b) => b.updatedAt - a.updatedAt)
  const ids = (t: BookmarkType) => rows.filter((b) => b.type === t).map((b) => b.itemId)
  const [words, cards, grammar, readings] = await Promise.all([
    db.words.bulkGet(ids('word')),
    db.cards.bulkGet(ids('word').map((id) => `word:${id}`)),
    db.grammar.bulkGet(ids('grammar')),
    db.readings.bulkGet(ids('reading')),
  ])
  return {
    words: words.flatMap((w, i) => (w ? [{ w, card: cards[i] }] : [])),
    lessons: {
      grammar: grammar.flatMap((g) => (g ? [{ id: g.id, to: `/grammar/${g.id}`, title: g.title, sub: g.pattern, hsk: g.hsk }] : [])),
      reading: readings.flatMap((r) => (r ? [{ id: r.id, to: `/reading/${r.id}`, title: r.topic, sub: r.title, hsk: r.hsk }] : [])),
      listen: [],
      speak: [],
      cloze: [],
      story: [],
    },
  }
}

/** Listening and fill-in lessons are files, not database rows. */
async function loadSavedDrills(kind: 'listen' | 'cloze', ids: string[]): Promise<Lesson[]> {
  if (!ids.length) return []
  const all = await loadDrills(kind).catch(() => [])
  return ids.flatMap((id) => {
    const d = all.find((x) => x.id === id)
    return d ? [{ id, to: `${DRILL_PATH[kind]}/${id}`, title: d.topic, sub: d.title, hsk: d.hsk }] : []
  })
}

async function loadSavedSpeaking(ids: string[]): Promise<Lesson[]> {
  if (!ids.length) return []
  const all = await loadSpeaking().catch(() => [])
  return ids.flatMap((id) => {
    const l = all.find((x) => x.id === id)
    return l ? [{ id, to: `/speak/${id}`, title: l.topic, sub: l.title }] : []
  })
}

async function loadSavedStories(ids: string[]): Promise<Lesson[]> {
  if (!ids.length) return []
  const all = await loadStories().catch(() => [])
  return ids.flatMap((id) => {
    const s = all.find((x) => x.id === id)
    return s ? [{ id, to: `/story/${id}`, title: storyName(s), sub: s.title, hsk: s.hsk }] : []
  })
}

export default function Saved() {
  const [params, setParams] = useSearchParams()
  const type = params.get('type') as BookmarkType | null
  const base = useLiveQuery(loadSaved, [])
  const drillIds = useLiveQuery(async () => (await db.bookmarks.where('type').anyOf('listen', 'speak', 'cloze', 'story').toArray()).filter((b) => b.on).sort((a, b) => b.updatedAt - a.updatedAt), [])
  const drills = useLiveQuery(async () => {
    if (!drillIds) return undefined
    const ids = (k: BookmarkType) => drillIds.filter((b) => b.type === k).map((b) => b.itemId)
    return { listen: await loadSavedDrills('listen', ids('listen')), speak: await loadSavedSpeaking(ids('speak')), cloze: await loadSavedDrills('cloze', ids('cloze')), story: await loadSavedStories(ids('story')) }
  }, [drillIds])
  if (!base || !drills) return null
  const lessons = { ...base.lessons, ...drills }
  const count = (t: BookmarkType) => (t === 'word' ? base.words.length : lessons[t].length)
  const total = GROUPS.reduce((n, g) => n + count(g.type), 0)
  const shown = GROUPS.filter((g) => (type ? g.type === type : count(g.type) > 0))
  const pick = (t: BookmarkType | null) => setParams(t ? { type: t } : {}, { replace: true })

  return (
    <>
      <div className="pt-4">
        <BackButton fallback="/" />
      </div>
      <PageHeader title="Đã lưu" sub={`${total} mục bạn đã đánh dấu`} />
      <div className="mb-3 flex flex-wrap gap-2">
        <button className={`chip ${type ? '' : 'chip-on'}`} onClick={() => pick(null)}>Tất cả · {total}</button>
        {GROUPS.map((g) => (
          <button key={g.type} className={`chip ${type === g.type ? 'chip-on' : ''}`} onClick={() => pick(g.type)}>{g.label} · {count(g.type)}</button>
        ))}
      </div>
      {(type ? count(type) : total) === 0 ? (
        <div className="card p-5 text-center">
          <p className="text-lg font-light">Chưa lưu mục nào ở đây</p>
          <p className="mt-1 text-sm font-light text-stone-600 dark:text-slate-300">
            Nhấn <BookmarkIcon on={false} className="inline h-4 w-4 align-text-bottom" /> bên cạnh một từ hoặc bài tập để lưu lại.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {shown.map((g) => (
            <section key={g.type}>
              {!type && <p className="label mb-1.5 px-1">{g.label}</p>}
              <ul className="card overflow-hidden">
                {g.type === 'word'
                  ? base.words.map(({ w, card }) => <WordRow key={w.id} w={w} card={card} saved />)
                  : lessons[g.type].map((l) => (
                    <li key={l.id} className="border-b border-stone-100 last:border-0 dark:border-slate-800">
                      <Link to={l.to} className="flex items-center gap-3 px-4 py-3 active:bg-white/60 dark:active:bg-white/5">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{l.title}</span>
                          <span className="hanzi block truncate text-sm text-stone-500 dark:text-slate-400">{l.sub}</span>
                        </span>
                        {l.hsk && <span className="shrink-0 text-xs text-stone-500 dark:text-slate-400">HSK {l.hsk}</span>}
                        <BookmarkButton type={g.type} itemId={l.id} on />
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
