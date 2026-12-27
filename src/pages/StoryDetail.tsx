import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { SavedToggle } from '../components/BookmarkButton'
import Button from '../components/Button'
import { STATUS, useNoted } from '../components/LessonGrammar'
import LevelBadge from '../components/LevelBadge'
import MemoryBadge from '../components/MemoryBadge'
import { BackButton } from '../components/PageStack'
import { ToneHanzi } from '../components/Pinyin'
import SpeakButton, { NoVoiceNote } from '../components/SpeakButton'
import { db } from '../db/db'
import { finishLesson } from '../db/drills'
import { storyLines, storyName, studyStoryWord } from '../db/stories'
import type { Story } from '../db/types'
import { READING_POINTS } from '../lib/stats'
import { speak } from '../lib/tts'
import { useStoredToggle } from '../lib/useStoredToggle'
import { useStories } from './useStories'
import { useStoryPlayer } from './useStoryPlayer'

type Tab = 'listen' | 'grammar' | 'words'
type Player = ReturnType<typeof useStoryPlayer>

type Part = 'pinyin' | 'vi'
const PARTS: { id: Part; label: string; cls: string }[] = [
  { id: 'pinyin', label: 'Pinyin', cls: 'text-stone-500 dark:text-slate-400' },
  { id: 'vi', label: 'Nghĩa', cls: 'font-light text-stone-700 dark:text-slate-300' },
]

/** Pinyin and meaning stay hidden until asked for: under one sentence, or everywhere at once. */
function useReveal() {
  const [allPinyin, togglePinyin] = useStoredToggle('storyPinyin', false)
  const [allVi, toggleVi] = useStoredToggle('storyVi', false)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const all = { pinyin: allPinyin, vi: allVi }
  return {
    all,
    toggleAll: (p: Part) => { setOpen((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith(p)))); (p === 'pinyin' ? togglePinyin : toggleVi)() },
    shown: (p: Part, i: number) => open[p + i] ?? all[p],
    toggle: (p: Part, i: number) => setOpen((o) => ({ ...o, [p + i]: !(o[p + i] ?? all[p]) })),
  }
}

/** The text by section; the sentence being read is lit and kept in view. */
function Listen({ s, player, reveal }: { s: Story; player: Player; reveal: ReturnType<typeof useReveal> }) {
  const current = useRef<HTMLDivElement>(null)
  const { at, playing } = player
  useEffect(() => { if (playing) current.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, [at, playing])
  const starts = s.sections.map((_, k) => s.sections.slice(0, k).reduce((n, x) => n + x.lines.length, 0))
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="label mr-1">Hiện cả bài</span>
        {PARTS.map((p) => (
          <button key={p.id} type="button" aria-pressed={reveal.all[p.id]} onClick={() => reveal.toggleAll(p.id)} className={`chip ${reveal.all[p.id] ? 'chip-on' : ''}`}>{p.label}</button>
        ))}
      </div>
      {!player.recorded && <NoVoiceNote />}
      {player.failed && (
        <div className="card flex items-center gap-3 p-3 pl-4 text-sm font-light">
          <span className="min-w-0 flex-1">Chưa tải được audio, đang dùng giọng đọc của iPhone.</span>
          <button type="button" onClick={player.retry} className="btn-soft shrink-0 px-4 py-2.5 text-xs">Thử lại</button>
        </div>
      )}
      {s.sections.map((sec, k) => (
        <section key={k} className="card px-2 py-4">
          <p className="mb-2 flex items-baseline gap-2 px-3"><span className="text-xs text-stone-400">{k + 1}</span><span className="text-lg font-light">{sec.title}</span></p>
          {sec.lines.map((x, j) => {
            const i = starts[k] + j
            const on = i === at
            return (
              <div key={i} ref={on ? current : undefined} aria-current={on || undefined} className={`rounded-2xl px-3 py-2 transition-colors ${on ? 'bg-[#2f6fb5] text-white shadow-[0_14px_28px_-14px_rgba(30,80,150,0.8)]' : ''}`}>
                <button type="button" onClick={() => player.pick(i)} className="block w-full text-left active:opacity-60">
                  <span className="hanzi block text-xl leading-relaxed">{x.zh}</span>
                  {PARTS.map((p) => reveal.shown(p.id, i) && <span key={p.id} className={`block text-sm ${on ? 'text-white/90' : p.cls}`}>{x[p.id]}</span>)}
                </button>
                <div className="-ml-1 mt-1 flex gap-1.5">
                  {PARTS.map((p) => {
                    const shown = reveal.shown(p.id, i)
                    return <button key={p.id} type="button" aria-pressed={shown} onClick={() => reveal.toggle(p.id, i)} className={`rounded-full px-3 py-1.5 text-xs ${on ? (shown ? 'bg-white text-[#2f6fb5]' : 'bg-white/20 text-white') : shown ? 'bg-stone-200/80 text-stone-700 dark:bg-white/15 dark:text-slate-200' : 'bg-white/70 text-stone-500 ring-1 ring-stone-200 dark:bg-white/5 dark:text-slate-400 dark:ring-white/10'}`}>{p.label}</button>
                  })}
                </div>
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}

const VOICES = [{ id: 'female', label: 'Nữ' }, { id: 'male', label: 'Nam' }] as const

function PlayerBar({ player, total }: { player: Player; total: number }) {
  const { at, playing, slow, recorded, voice, once } = player
  const step = 'flex h-11 w-11 items-center justify-center rounded-full text-lg disabled:opacity-30'
  return (
    <div className="player-bar sticky z-10 mt-3 rounded-[2rem] bg-white/95 p-1.5 shadow-[0_12px_30px_-12px_rgba(30,60,110,0.45)] ring-1 ring-white backdrop-blur-xl dark:bg-slate-900/95 dark:ring-white/10">
      <div className="mx-5 mb-1 mt-1 h-1 overflow-hidden rounded-full bg-stone-200 dark:bg-white/10">
        <div className="h-full rounded-full bg-stone-900 transition-all dark:bg-slate-100" style={{ width: `${((at + 1) / total) * 100}%` }} />
      </div>
      <div className="flex items-center justify-between px-2">
        <span className="w-16 text-xs text-stone-500 dark:text-slate-400">Câu {at + 1}/{total}</span>
        <button type="button" aria-label="Câu trước" disabled={at === 0} onClick={() => player.pick(at - 1)} className={step}>‹</button>
        <button type="button" aria-label={playing ? 'Tạm dừng' : 'Nghe'} onClick={player.toggle} className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-900 text-white active:bg-stone-700 dark:bg-slate-100 dark:text-slate-900">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="currentColor">{playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.2v13.6L19 12z" />}</svg>
        </button>
        <button type="button" aria-label="Câu sau" disabled={at === total - 1} onClick={() => player.pick(at + 1)} className={step}>›</button>
        {recorded ? <span className="w-16" /> : <button type="button" aria-pressed={slow} onClick={player.toggleSlow} className={`w-16 rounded-full py-2 text-xs ${slow ? 'bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-white/80 ring-1 ring-stone-200 dark:bg-white/10 dark:ring-white/10'}`}>Chậm</button>}
      </div>
      {recorded && (
        <div className="mt-1 flex items-center justify-between gap-2 px-1 pb-1">
          <div role="group" aria-label="Giọng đọc" className="flex rounded-full bg-stone-200/70 p-0.5 dark:bg-white/10">
            {VOICES.map((v) => (
              <button key={v.id} type="button" aria-pressed={voice === v.id} onClick={() => player.chooseVoice(v.id)} className={`h-11 w-16 rounded-full text-sm ${voice === v.id ? 'bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-600 dark:text-slate-300'}`}>{v.label}</button>
            ))}
          </div>
          <button type="button" aria-pressed={once} onClick={player.toggleOnce} className={`h-11 rounded-full px-4 text-sm ${once ? 'bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-white/80 text-stone-600 ring-1 ring-stone-200 dark:bg-white/10 dark:text-slate-300 dark:ring-white/10'}`}>Chỉ đọc một câu</button>
        </div>
      )}
    </div>
  )
}

/** Marking a story as heard counts like the other lessons. */
function Finish({ s, next, onDone }: { s: Story; next?: Story; onDone: () => void }) {
  const total = storyLines(s).length
  const times = useLiveQuery(() => db.drillResults.where('drillId').equals(s.id).count(), [s.id]) ?? 0
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'counted'>('idle')
  async function finish() {
    setState('busy')
    try {
      const days = (await db.drillResults.where('drillId').equals(s.id).toArray()).map((r) => r.day)
      const res = await finishLesson(s.id, 'story', total, total)
      onDone()
      setState(days.includes(res.day) ? 'done' : 'counted')
    } catch (e) { setState('idle'); throw e }
  }
  const done = state === 'done' || state === 'counted'
  return (
    <div className="mt-3 space-y-3">
      {done ? (
        <div className="card card-lilac p-5 text-center">
          <p className="text-xl font-light">Đã nghe xong 🎉</p>
          {state === 'counted' && <p className="mt-1 text-xs text-stone-600 dark:text-slate-300">+{READING_POINTS} vào mục tiêu hôm nay</p>}
        </div>
      ) : (
        <Button variant="primary" disabled={state === 'busy'} onClick={finish}>✓ Tôi đã nghe xong</Button>
      )}
      {times > 0 && !done && <p className="text-center text-xs text-stone-500 dark:text-slate-400">Đã nghe xong {times} lần</p>}
      {next && <Link to={`/story/${next.id}`} className="btn-soft block py-3.5 text-center">Phần tiếp theo: {storyName(next)} →</Link>}
    </div>
  )
}

/** What the story teaches, tied to the app's grammar points and how well they are remembered. */
function Grammar({ s }: { s: Story }) {
  const noted = useNoted(useMemo(() => [...new Set(s.grammar.map((g) => g.id))], [s]))
  if (!noted) return null
  return (
    <div className="space-y-3">
      {s.grammar.map((x, i) => {
        const n = noted.find((k) => k.g.id === x.id)
        return (
          <section key={i} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="hanzi text-lg font-medium">{x.pattern}</p>
              {n?.g.hsk && <LevelBadge hsk={n.g.hsk} />}
            </div>
            <p className="text-sm text-stone-600 dark:text-slate-300">{x.meaning}</p>
            <button type="button" onClick={() => speak(x.example.zh)} className="mt-3 block w-full rounded-2xl bg-white/60 px-3 py-2 text-left active:bg-white dark:bg-white/5">
              <span className="hanzi block text-lg leading-relaxed">{x.example.zh}</span>
              <span className="block text-sm text-stone-500 dark:text-slate-400">{x.example.pinyin}</span>
              <span className="block text-sm font-light text-stone-700 dark:text-slate-300">{x.example.vi}</span>
            </button>
            {n && (
              <Link to={`/grammar/${n.g.id}`} className="mt-2 flex items-center gap-2 px-1 py-1.5 text-sm">
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${STATUS[n.status].color}`}>{STATUS[n.status].label}</span>
                <span className="min-w-0 flex-1 truncate text-right text-stone-600 dark:text-slate-300">Giải thích và bài tập</span>
                <span className="text-stone-300">›</span>
              </Link>
            )}
          </section>
        )
      })}
    </div>
  )
}

function Words({ s }: { s: Story }) {
  const lines = useMemo(() => storyLines(s), [s])
  const [busy, setBusy] = useState(false)
  // Each key word with the app's word (when it has one) and its review card.
  const rows = useLiveQuery(async () => {
    const found = await db.words.where('hanzi').anyOf(s.words.map((w) => w.hanzi)).toArray()
    const words = s.words.map((w) => found.find((x) => x.id === w.wordId) ?? found.find((x) => x.hanzi === w.hanzi))
    const cards = await db.cards.bulkGet(words.map((w) => `word:${w?.id}`))
    return s.words.map((w, i) => ({ w, id: words[i]?.id, card: cards[i] }))
  }, [s])
  if (!rows) return null
  const left = rows.filter((r) => !r.card)
  async function add(list: Story['words']) {
    setBusy(true)
    try { for (const w of list) await studyStoryWord(s, w) } finally { setBusy(false) }
  }
  return (
    <div className="space-y-3">
      {left.length > 0 ? (
        <Button variant="primary" disabled={busy} onClick={() => add(left.map((r) => r.w))}>+ Thêm {left.length === rows.length ? 'cả ' : ''}{left.length} từ vào ôn tập</Button>
      ) : (
        <p className="card p-4 text-center text-sm font-light">Tất cả từ khóa đã có trong ôn tập ✓</p>
      )}
      <ul className="card overflow-hidden">
        {rows.map(({ w, id, card }) => {
          const head = (
            <>
              <ToneHanzi hanzi={w.hanzi} pinyin={w.pinyin} className="text-2xl" />
              <span className="ml-2 text-sm text-stone-500 dark:text-slate-400">{w.pinyin}</span>
              <span className="block text-sm">{w.vi}</span>
            </>
          )
          return (
            <li key={w.hanzi} className="border-b border-stone-100 px-4 py-3 last:border-0 dark:border-slate-800">
              <div className="flex items-center gap-3">
                {id ? <Link to={`/word/${id}`} className="min-w-0 flex-1">{head}</Link> : <div className="min-w-0 flex-1">{head}</div>}
                <SpeakButton text={w.hanzi} size="sm" />
                {!card ? (
                  <button type="button" disabled={busy} aria-label={`Thêm ${w.hanzi} vào ôn tập`} onClick={() => add([w])} className="btn-soft shrink-0 px-3 py-1.5 text-xs">+ Ôn tập</button>
                ) : card.state === 0 ? (
                  <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-300">✓ Đã thêm</span>
                ) : <MemoryBadge card={card} compact />}
              </div>
              {w.line !== undefined && <button type="button" onClick={() => speak(lines[w.line!].zh)} className="hanzi mt-1.5 block w-full truncate text-left text-sm text-stone-500 dark:text-slate-400">{lines[w.line].zh}</button>}
            </li>
          )
        })}
      </ul>
      <p className="px-2 text-[11px] font-light text-stone-500 dark:text-slate-400">Từ được thêm sẽ học trước các từ mới khác, theo số từ mới mỗi ngày của bạn.</p>
    </div>
  )
}

function StoryView({ s, next }: { s: Story; next?: Story }) {
  const [tab, setTab] = useState<Tab>('listen')
  const total = storyLines(s).length
  const player = useStoryPlayer(s)
  const reveal = useReveal()
  /** The other tabs read their examples aloud, so a recording stops first. */
  function open(t: Tab) {
    if (t !== 'listen' && player.recorded) player.halt()
    setTab(t)
  }
  const tabs: { id: Tab; label: string }[] = [{ id: 'listen', label: 'Nghe' }, { id: 'grammar', label: 'Ngữ pháp' }, { id: 'words', label: 'Từ khóa' }]
  return (
    <>
      <div className="flex items-center justify-between pt-4">
        <BackButton fallback="/story" />
        <SavedToggle type="story" itemId={s.id} />
      </div>
      <header className="pb-4 pt-3">
        <p className="flex items-center gap-2"><LevelBadge hsk={s.hsk} /><span className="label">{s.part ? `Phần ${s.part} · ` : ''}{total} câu · {s.words.length} từ khóa</span></p>
        <h1 className="mt-2 text-[32px] font-light leading-tight tracking-tight">{s.topic}</h1>
        <p className="hanzi mt-1 text-xl text-stone-600 dark:text-slate-300">{s.title}</p>
      </header>
      <div role="tablist" className="mb-3 flex rounded-full bg-white/50 p-1 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => open(t.id)} className={`flex-1 rounded-full py-2.5 text-sm ${tab === t.id ? 'bg-stone-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-600 dark:text-slate-300'}`}>{t.label}</button>
        ))}
      </div>
      {tab === 'grammar' ? <Grammar s={s} /> : tab === 'words' ? <Words s={s} /> : (
        <>
          <Listen s={s} player={player} reveal={reveal} />
          <Finish s={s} next={next} onDone={player.reset} />
          <PlayerBar player={player} total={total} />
        </>
      )}
    </>
  )
}

/** One story: listen and follow, its grammar, its key words. */
export default function StoryDetail() {
  const { id = '' } = useParams()
  const { stories, error } = useStories()
  const s = stories?.find((x) => x.id === id)
  if (error || (stories && !s)) return <p className="p-4">Không tìm thấy câu chuyện này.</p>
  if (!s || !stories) return null
  return <StoryView s={s} next={s.part ? stories.find((x) => x.topic === s.topic && x.part === s.part! + 1) : undefined} />
}
