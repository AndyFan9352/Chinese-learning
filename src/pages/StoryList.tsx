import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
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

const NONE = new Set<string>()

const Chevron = ({ open }: { open?: boolean }) => (
  <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${open ? 'bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-white/80 text-stone-500 ring-1 ring-stone-200 dark:bg-white/10 dark:text-slate-300 dark:ring-white/10'}`}>
    <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${open === undefined ? '' : open ? '-rotate-90' : 'rotate-90'}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>
  </span>
)

const Continue = ({ at, lines }: { at: number; lines: number }) => (
  <span className="mt-1.5 inline-block rounded-full bg-stone-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900">Nghe tiếp · câu {at + 1}/{lines}</span>
)

interface Marks { done: Set<string>; saved: Set<string> }

function Part({ s, done, saved }: { s: Story } & Marks) {
  const lines = storyLines(s).length
  const at = storyPlace(s.id, lines, useUnfinished())
  const heard = done.has(s.id)
  return (
    <li>
      <Link to={`/story/${s.id}`} className="flex items-center gap-3 rounded-2xl bg-white/60 px-3 py-3 active:bg-white dark:bg-white/5 dark:active:bg-white/10">
        <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm ${heard ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300' : 'bg-stone-200/70 text-stone-600 dark:bg-white/10 dark:text-slate-300'}`}>{heard ? '✓' : s.part}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">Phần {s.part}{heard && <span className="sr-only"> (đã nghe)</span>}</span>
          <span className="block truncate text-xs text-stone-500 dark:text-slate-400">{s.sections.map((x) => x.title).join(' · ')}</span>
          <span className="block text-xs text-stone-400">{lines} câu · {s.words.length} từ khóa</span>
          {at > 0 && <Continue at={at} lines={lines} />}
        </span>
        <BookmarkButton type="story" itemId={s.id} on={saved.has(s.id)} />
      </Link>
    </li>
  )
}

/** One box per story. A story in parts opens to show them; a story in one piece goes straight to listening. */
function StoryBox({ topic, parts, done, saved }: { topic: string; parts: Story[] } & Marks) {
  const [open, setOpen] = useState(false)
  const places = useUnfinished()
  const [first] = parts
  const count = (s: Story) => storyLines(s).length
  const inParts = !!first.part
  const at = inParts ? 0 : storyPlace(first.id, count(first), places)
  const heard = parts.filter((s) => done.has(s.id)).length
  const facts = [
    inParts && `${parts.length} phần`,
    `${parts.reduce((n, s) => n + count(s), 0)} câu`,
    heard > 0 && (inParts ? `đã nghe ${heard}/${parts.length}` : '✓ đã nghe'),
  ].filter(Boolean)
  const head = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-light">{topic}</span>
        <span className="hanzi block truncate text-sm text-stone-500 dark:text-slate-400">{first.title}</span>
        <span className="mt-1.5 flex items-center gap-2 text-xs text-stone-500 dark:text-slate-400"><LevelBadge hsk={first.hsk} /><span className="truncate">{facts.join(' · ')}</span></span>
        {at > 0 && <Continue at={at} lines={count(first)} />}
      </span>
      {!inParts && <BookmarkButton type="story" itemId={first.id} on={saved.has(first.id)} />}
      <Chevron open={inParts ? open : undefined} />
    </>
  )
  const cls = 'flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-white/60 dark:active:bg-white/5'
  return (
    <section className="card overflow-hidden">
      {inParts ? <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cls}>{head}</button> : <Link to={`/story/${first.id}`} className={cls}>{head}</Link>}
      {open && <ul className="space-y-1.5 px-2 pb-2">{parts.map((s) => <Part key={s.id} s={s} done={done} saved={saved} />)}</ul>}
    </section>
  )
}

/** Long listening texts, each with its level. */
export default function StoryList() {
  const { stories, error } = useStories()
  const [params, setParams] = useSearchParams()
  const level = Number(params.get('level') ?? 0)
  const saved = useBookmarks('story')
  const done = useLiveQuery(async () => new Set((await db.drillResults.toArray()).filter((r) => r.kind === 'story').map((r) => r.drillId)), [])
  const levels = [...new Set(stories?.map((s) => s.hsk))].sort()
  const groups = groupStories(stories?.filter((s) => !level || s.hsk === level) ?? [])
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
          <div className="space-y-2.5">
            {groups.map((g) => <StoryBox key={g.topic} topic={g.topic} parts={g.parts} done={done ?? NONE} saved={saved} />)}
          </div>
        </>
      )}
    </>
  )
}
