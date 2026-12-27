import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import BookmarkButton from '../components/BookmarkButton'
import LevelBadge from '../components/LevelBadge'
import PageHeader from '../components/PageHeader'
import SavedLink from '../components/SavedLink'
import StudySwitch from '../components/StudySwitch'
import { useBookmarks } from '../db/bookmarks'
import { db } from '../db/db'
import { groupStories, storyLines } from '../db/stories'
import type { Story } from '../db/types'
import { storyPlace, useUnfinished } from '../lib/unfinished'
import { useStories } from './useStories'

function Row({ s, done, saved }: { s: Story; done: boolean; saved: boolean }) {
  const lines = storyLines(s).length
  const at = storyPlace(s.id, lines, useUnfinished())
  return (
    <li className="border-b border-stone-100 last:border-0 dark:border-slate-800">
      <Link to={`/story/${s.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-white/60 dark:active:bg-white/5">
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{s.part ? `Phần ${s.part}` : s.topic}</span>
          <span className="block truncate text-sm text-stone-500 dark:text-slate-400">
            {s.part ? s.sections.map((x) => x.title).join(' · ') : <span className="hanzi">{s.title}</span>}
          </span>
          <span className="mt-1 flex items-center gap-2 text-xs text-stone-400"><LevelBadge hsk={s.hsk} /><span className="truncate">{lines} câu · {s.words.length} từ khóa · {new Set(s.grammar.map((g) => g.id)).size} ngữ pháp</span></span>
          {at > 0 && <span className="mt-1.5 inline-block rounded-full bg-stone-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900">Nghe tiếp · câu {at + 1}/{lines}</span>}
        </span>
        {done && <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800 dark:bg-green-950 dark:text-green-300">✓ Đã nghe</span>}
        <BookmarkButton type="story" itemId={s.id} on={saved} />
      </Link>
    </li>
  )
}

/** Long listening texts, each with its level; the parts of one story sit together. */
export default function StoryList() {
  const { stories, error } = useStories()
  const [params, setParams] = useSearchParams()
  const level = Number(params.get('level') ?? 0)
  const saved = useBookmarks('story')
  const done = useLiveQuery(async () => new Set((await db.drillResults.toArray()).filter((r) => r.kind === 'story').map((r) => r.drillId)), [])
  const levels = [...new Set(stories?.map((s) => s.hsk))].sort()
  const groups = groupStories(stories?.filter((s) => !level || s.hsk === level) ?? [])
  const row = (s: Story) => <Row key={s.id} s={s} done={!!done?.has(s.id)} saved={saved.has(s.id)} />
  return (
    <>
      <StudySwitch />
      <PageHeader title="Câu chuyện" sub="Nghe cả câu chuyện, theo dõi từng câu" action={<SavedLink type="story" />} />
      {error ? (
        <p className="card p-4 text-sm">Không tải được bài. Hãy mở ứng dụng khi có mạng một lần.</p>
      ) : !stories ? (
        <p className="card p-4 text-sm">Đang tải…</p>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            {[0, ...levels].map((l) => (
              <button key={l} type="button" aria-pressed={l === level} className={`chip ${l === level ? 'chip-on' : ''}`} onClick={() => setParams(l ? { level: String(l) } : {}, { replace: true })}>{l ? `HSK ${l}` : 'Tất cả'}</button>
            ))}
          </div>
          <div className="space-y-3">
            {groups.map((g) => (
              <section key={g.topic} className="card overflow-hidden">
                {g.parts[0].part && (
                  <p className="flex items-baseline gap-2 border-b border-stone-100 px-4 pb-2.5 pt-4 dark:border-slate-800">
                    <span className="min-w-0 truncate text-lg font-light">{g.topic}</span>
                    <span className="hanzi text-sm text-stone-500 dark:text-slate-400">{g.parts[0].title}</span>
                    <span className="ml-auto shrink-0 text-xs text-stone-400">{g.parts.length} phần</span>
                  </p>
                )}
                <ul>{g.parts.map(row)}</ul>
              </section>
            ))}
          </div>
        </>
      )}
    </>
  )
}
