import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { DRILL_PATH } from '../db/drills'
import type { ClozeItem, Drill, ListenItem } from '../db/types'
import type { Mark } from '../lib/dictation'
import { READING_POINTS } from '../lib/stats'
import { speak, speakAll } from '../lib/tts'
import type { DrillDoneState, DrillRun } from '../pages/useDrill'
import { SavedToggle } from './BookmarkButton'
import Button from './Button'
import LessonGrammar, { GrammarSummary } from './LessonGrammar'
import { BackButton } from './PageStack'
import { NoVoiceNote } from './SpeakButton'

export const clozeText = (it: ClozeItem) => it.before + it.answer + it.after
const itemText = (it: ListenItem | ClozeItem) => ('zh' in it ? it.zh : clozeText(it))

/** Title, "do the exercise / whole text" tabs, progress, and the start and end screens. */
export function DrillShell({ d, next, run, children }: { d: Drill; next?: Drill; run: DrillRun; children: ReactNode }) {
  const [tab, setTab] = useState<'run' | 'full' | 'grammar'>('run')
  const n = run.queue.length
  const at = run.stage === 'done' ? n : run.pos
  const tabCls = (on: boolean) => `flex-1 rounded-full py-2.5 text-sm ${on ? 'bg-stone-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-600 dark:text-slate-300'}`
  return (
    <>
      <div className="flex items-center justify-between pt-4">
        <BackButton fallback={DRILL_PATH[d.kind]} />
        <SavedToggle type={d.kind} itemId={d.id} />
      </div>
      <header className="pb-4 pt-3">
        <p className="label">HSK {d.hsk} · Bài {d.order}</p>
        <h1 className="mt-1 text-[32px] font-light leading-tight tracking-tight">{d.topic}</h1>
        <p className="hanzi mt-1 text-xl text-stone-600 dark:text-slate-300">{d.title}</p>
      </header>
      <div role="tablist" className="mb-3 flex rounded-full bg-white/50 p-1 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
        <button role="tab" aria-selected={tab === 'run'} className={tabCls(tab === 'run')} onClick={() => setTab('run')}>Làm bài</button>
        <button role="tab" aria-selected={tab === 'full'} className={tabCls(tab === 'full')} onClick={() => setTab('full')}>Toàn bài</button>
        <button role="tab" aria-selected={tab === 'grammar'} className={tabCls(tab === 'grammar')} onClick={() => setTab('grammar')}>Ngữ pháp</button>
      </div>
      {tab === 'grammar' ? <LessonGrammar d={d} /> : tab === 'full' ? <FullText d={d} run={run} /> : run.stage === 'choose' ? <DrillChoose d={d} run={run} /> : (
        <>
          <div className="mb-3 flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/60 dark:bg-white/10">
              <div className="h-full rounded-full bg-stone-900 transition-all dark:bg-slate-100" style={{ width: `${(at / n) * 100}%` }} />
            </div>
            <span className="shrink-0 text-xs text-stone-500 dark:text-slate-400">{run.retry ? 'Câu sai' : 'Câu'} {Math.min(at + 1, n)}/{n} · đúng {run.correct}</span>
          </div>
          {run.done ? <DrillDone d={d} done={run.done} next={next} onStart={run.start} /> : children}
          {!run.done && run.pos > 0 && <button type="button" onClick={() => run.start(run.retry, run.queue)} className="mt-3 w-full py-1 text-center text-sm text-stone-500 underline dark:text-slate-400">Làm lại từ đầu</button>}
          <GrammarSummary d={d} onOpen={() => setTab('grammar')} />
        </>
      )}
    </>
  )
}

/** Opening a lesson that was not all correct: redo everything or only the wrong sentences. */
function DrillChoose({ d, run }: { d: Drill; run: DrillRun }) {
  const n = run.lastMissed.length
  if (!n) return <PickWrong d={d} run={run} />
  return (
    <div className="card space-y-3 p-5">
      <div>
        <p className="text-xl font-light">Lần trước còn {n} câu sai</p>
        <p className="mt-1 text-sm font-light text-stone-600 dark:text-slate-300">Bạn muốn làm lại phần nào?</p>
      </div>
      <Button variant="primary" onClick={() => run.start(true)}>Chỉ làm {n} câu sai</Button>
      <Button onClick={() => run.start(false)}>Làm lại cả bài · {d.items.length} câu</Button>
    </div>
  )
}

/** An old result knows the score but not which sentences were wrong: let the learner tick them. */
function PickWrong({ d, run }: { d: Drill; run: DrillRun }) {
  const [picked, setPicked] = useState<number[]>([])
  const { correct = 0, total = 0 } = run.last ?? {}
  const toggle = (i: number) => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i].sort((a, b) => a - b))
  return (
    <div className="card space-y-3 p-5">
      <div>
        <p className="text-xl font-light">Lần trước đúng {correct}/{total}, sai {total - correct} câu</p>
        <p className="mt-1 text-sm font-light text-stone-600 dark:text-slate-300">Lần đó ứng dụng chưa ghi lại câu nào sai. Chọn câu bạn muốn làm lại, hoặc làm cả bài.</p>
      </div>
      <Button variant="primary" disabled={!picked.length} onClick={() => run.startPicked(picked)}>{picked.length ? `Chỉ làm ${picked.length} câu đã chọn` : 'Chọn câu bên dưới'}</Button>
      <Button onClick={() => run.start(false)}>Làm lại cả bài · {d.items.length} câu</Button>
      <ul className="space-y-2 pt-1">
        {d.items.map((it, i) => {
          const on = picked.includes(i)
          return (
            <li key={i}>
              <button type="button" aria-pressed={on} onClick={() => toggle(i)} className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm ${on ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-white/60 dark:bg-white/5'}`}>
                <span className="w-5 shrink-0 text-right text-xs opacity-60">{i + 1}</span>
                <span className="min-w-0 flex-1 font-light">{it.vi}</span>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ring-1 ${on ? 'ring-rose-300' : 'ring-stone-300 dark:ring-slate-600'}`}>{on && '✓'}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function useStoredToggle(key: string, initial: boolean): [boolean, () => void] {
  const [on, setOn] = useState(() => (localStorage.getItem(key) ?? String(initial)) === 'true')
  return [on, () => { localStorage.setItem(key, String(!on)); setOn(!on) }]
}

/** The whole dialogue or text. Sentences not done yet stay hidden until asked for. */
function FullText({ d, run }: { d: Drill; run: DrillRun }) {
  const [showPinyin, togglePinyin] = useStoredToggle('drillPinyin', true)
  const [showVi, toggleVi] = useStoredToggle('drillVi', true)
  const [showAll, setShowAll] = useState(false)
  const [playing, setPlaying] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])
  const hidden = d.items.filter((_, i) => !run.revealed(i)).length

  async function playAll() {
    if (playing) { stop.current?.(); return }
    setPlaying(true)
    stop.current = await speakAll(d.items.map(itemText), () => { setPlaying(false); stop.current = null })
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={togglePinyin} className={`chip ${showPinyin ? 'chip-on' : ''}`}>Pinyin</button>
        <button type="button" onClick={toggleVi} className={`chip ${showVi ? 'chip-on' : ''}`}>Tiếng Việt</button>
        <button type="button" onClick={playAll} className="btn-soft ml-auto px-4 py-1.5 text-sm">{playing ? '■ Dừng' : '🔊 Nghe cả bài'}</button>
      </div>
      <NoVoiceNote />
      {hidden > 0 && (
        <div className="flex items-center gap-3 rounded-3xl bg-white/50 px-4 py-2.5 text-sm ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
          <span className="min-w-0 flex-1 font-light text-stone-600 dark:text-slate-300">{showAll ? 'Đang hiện cả câu chưa làm.' : `${hidden} câu chưa làm đang được che.`}</span>
          <button type="button" className="shrink-0 font-medium" onClick={() => setShowAll(!showAll)}>{showAll ? 'Che lại' : 'Hiện hết'}</button>
        </div>
      )}
      <section className="card p-4">
        <div className="space-y-3">
          {d.items.map((it, i) => {
            const open = showAll || run.revealed(i)
            const mark = run.marks[i]
            return (
              <button key={i} type="button" onClick={() => { stop.current?.(); speak(itemText(it)) }} className="flex w-full items-start gap-2 rounded-2xl px-1 py-0.5 text-left active:bg-white/60 dark:active:bg-white/5">
                <span className="min-w-0 flex-1">
                  {'zh' in it ? (
                    <>
                      {it.speaker && <span className="hanzi block text-xs font-medium text-sky-700 dark:text-sky-300">{it.speaker}</span>}
                      {open ? <span className="hanzi block text-xl leading-relaxed">{it.zh}</span> : <span className="block text-xl leading-relaxed tracking-widest text-stone-400" aria-label="Câu chưa làm">{'•'.repeat(it.zh.replace(/\p{P}/gu, '').length)}</span>}
                    </>
                  ) : (
                    <span className="hanzi block text-xl leading-relaxed">
                      {it.before}
                      {open ? <span className="font-medium text-green-700 underline decoration-2 underline-offset-4 dark:text-green-400">{it.answer}</span> : <span className="tracking-widest text-stone-400">{'＿'.repeat(it.answer.length)}</span>}
                      {it.after}
                    </span>
                  )}
                  {open && showPinyin && <span className="block text-sm text-stone-500 dark:text-slate-400">{it.pinyin}</span>}
                  {showVi && (open || !('zh' in it)) && <span className="block text-sm font-light text-stone-700 dark:text-slate-300">{it.vi}</span>}
                </span>
                {mark && <span className={`mt-1 shrink-0 rounded-full px-2 py-0.5 text-xs ${mark === 'ok' ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'}`}>{mark === 'ok' ? '✓ Đúng' : '✗ Sai'}</span>}
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-[11px] font-light text-stone-400">Chạm vào một câu để nghe câu đó.</p>
      </section>
    </div>
  )
}

/** Characters coloured right (green) or wrong (rose). */
export function Marks({ marks, className = '' }: { marks: Mark[]; className?: string }) {
  return (
    <span className={`hanzi ${className}`}>
      {marks.map((m, i) => (
        <span key={i} className={m.ok ? 'text-green-700 dark:text-green-400' : 'rounded bg-rose-200/80 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200'}>{m.ch}</span>
      ))}
    </span>
  )
}

export function SpeedButtons({ onPlay, onSlow }: { onPlay: () => void; onSlow: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onPlay} aria-label="Nghe" className="flex h-14 w-14 items-center justify-center rounded-full bg-stone-900 text-xl text-white active:bg-stone-700 dark:bg-slate-100 dark:text-slate-900">🔊</button>
      <button type="button" onClick={onSlow} className="btn-soft px-4 py-2 text-sm">🐢 Chậm</button>
    </div>
  )
}

/** End of a lesson: score, the sentences missed, redo and next lesson. */
function DrillDone({ d, done, next, onStart }: { d: Drill; done: DrillDoneState; next?: Drill; onStart: (onlyMissed: boolean) => void }) {
  const { right, total, missed, retry, counted } = done
  const perfect = missed.length === 0
  const fixed = missed.length - (total - right)
  const message = perfect ? (retry ? 'Đã sửa hết câu sai 🎉' : 'Xuất sắc! Đúng hết rồi 🎉')
    : right === total ? `Đúng hết, nhưng có ${missed.length} câu phải sửa mới đúng.`
    : right / total >= 0.7 ? 'Tốt lắm! Xem lại vài câu bên dưới nhé.' : 'Cố lên! Làm lại để nhớ hơn nhé.'
  return (
    <div className="space-y-3">
      <div className={`card p-5 text-center ${perfect ? 'card-lilac' : ''}`}>
        <p className="text-5xl font-light">{right}/{total}</p>
        <p className="mt-2 font-light">{message}</p>
        {counted && <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">+{READING_POINTS} vào mục tiêu hôm nay</p>}
        {retry && <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">Điểm cả bài vẫn là {done.result.correct}/{done.result.total}</p>}
      </div>
      {missed.length > 0 && (
        <div className="card p-4">
          <p className="label mb-2">Câu cần xem lại · {missed.length}{!perfect && right < total && fixed > 0 && ` (gồm ${fixed} câu phải sửa mới đúng)`}</p>
          <ul className="space-y-2">
            {missed.map((i) => (
              <li key={i}>
                <span className="hanzi block text-lg">{itemText(d.items[i])}</span>
                <span className="block text-sm font-light text-stone-500 dark:text-slate-400">{d.items[i].vi}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {missed.length > 0 && <Button variant="primary" onClick={() => onStart(true)}>Chỉ làm lại {missed.length} câu sai</Button>}
      <Button onClick={() => onStart(false)}>Làm lại cả bài</Button>
      {next ? (
        <Link to={`${DRILL_PATH[d.kind]}/${next.id}`} className={`${missed.length ? 'btn-soft' : 'btn-dark'} block py-3.5 text-center`}>Bài tiếp theo: {next.topic} →</Link>
      ) : (
        <Link to={DRILL_PATH[d.kind]} className={`${missed.length ? 'btn-soft' : 'btn-dark'} block py-3.5 text-center`}>Về danh sách bài</Link>
      )}
    </div>
  )
}
