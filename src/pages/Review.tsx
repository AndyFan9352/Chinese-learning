import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { ToneHanzi, TonePinyin } from '../components/Pinyin'
import { ExampleTranslations } from '../components/ExampleList'
import SpeakButton, { NoVoiceNote } from '../components/SpeakButton'
import { WordGrammarBrief } from '../components/WordGrammar'
import { db } from '../db/db'
import ExerciseView from '../components/ExerciseView'
import { answer, cardFor, loadQueue, undoAnswer, type Undo } from '../db/review'
import { useSettings } from '../db/settings'
import type { GrammarPoint, ItemType, SrsCard, Word } from '../db/types'
import { checkMeaning } from '../lib/answerCheck'
import { pickExercise } from '../lib/exercise'
import { itemKey } from '../lib/queue'
import { formatInterval, previewDue, type Grade } from '../lib/srs'
import { speak } from '../lib/tts'
import PosBadges from '../components/PosBadges'
import { wordMeanings } from '../lib/pos'

type Q = Awaited<ReturnType<typeof loadQueue>>

const GRADES: { g: Grade; label: string; cls: string }[] = [
  { g: 1, label: 'Quên', cls: 'bg-[#e8bccb] text-[#5a2336] dark:bg-[#55303f] dark:text-[#f3d3de]' },
  { g: 2, label: 'Khó', cls: 'bg-[#efd5b2] text-[#5b3d12] dark:bg-[#4f3d25] dark:text-[#f2ddbd]' },
  { g: 3, label: 'Được', cls: 'bg-[#c2e0cb] text-[#1f4a2c] dark:bg-[#29453a] dark:text-[#cfeedd]' },
  { g: 4, label: 'Dễ', cls: 'bg-[#c3d5f2] text-[#1d3762] dark:bg-[#283c5e] dark:text-[#d3e1f8]' },
]

function Counts({ q }: { q: Q }) {
  return (
    <div className="flex justify-center gap-4 text-sm font-medium">
      <span className="text-sky-600 dark:text-sky-400" title="Từ mới">{q.fresh} mới</span>
      <span className="text-rose-600 dark:text-rose-400" title="Đang học">{q.learning} đang học</span>
      <span className="text-green-600 dark:text-green-400" title="Ôn tập">{q.review} ôn</span>
    </div>
  )
}

type Item = { kind: 'word'; word: Word } | { kind: 'grammar'; g: GrammarPoint }

async function loadItem(c: SrsCard): Promise<Item | null> {
  if (c.itemType === 'grammar') {
    const g = await db.grammar.get(c.itemId)
    return g ? { kind: 'grammar', g } : null
  }
  const w = await db.words.get(c.itemId)
  return w ? { kind: 'word', word: w } : null
}

function sayItem(item: Item | null) {
  if (item?.kind === 'word') speak(item.word.hanzi)
}

function GradeButtons({ card, busy, onRate, suggest }: { card: SrsCard; busy: boolean; onRate: (g: Grade) => void; suggest?: Grade }) {
  const due = previewDue(card)
  const now = Date.now()
  return (
    <div className="grid grid-cols-4 gap-2">
      {GRADES.map(({ g, label, cls }) => (
        <button
          key={g}
          disabled={busy}
          onClick={() => onRate(g)}
          className={`rounded-3xl py-3.5 ring-1 ring-white/70 active:opacity-80 disabled:opacity-50 dark:ring-white/10 ${cls} ${suggest === g ? 'ring-4 ring-offset-2 ring-rose-300 ring-offset-transparent dark:ring-rose-800' : ''}`}
        >
          <span className="block font-medium">{label}</span>
          <span className="block text-xs opacity-70">{formatInterval(due[g] - now)}</span>
        </button>
      ))}
    </div>
  )
}

function time(ts: number) {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function Review() {
  const settings = useSettings()
  const [q, setQ] = useState<Q | null>(null)
  const [params] = useSearchParams()
  const [started, setStarted] = useState(() => params.get('go') === '1')
  const [card, setCard] = useState<SrsCard | null>(null)
  const [item, setItem] = useState<Item | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [typed, setTyped] = useState('')
  /** Grammar: lesson shown (new point) → exercise → checked (true/false). */
  const [lessonDone, setLessonDone] = useState(false)
  const [checked, setChecked] = useState<boolean | null>(null)
  const [undo, setUndo] = useState<{ u: Undo; cardId: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const shownAt = useRef(0)
  const lastId = useRef<string | null>(null)
  const contentCount = useLiveQuery(async () => (await db.words.count()) + (await db.grammar.count()), [])

  const show = useCallback(async (c: SrsCard, say: boolean) => {
    const it = await loadItem(c)
    lastId.current = c.id
    setCard(c)
    setItem(it)
    setRevealed(false)
    setTyped('')
    setLessonDone(false)
    setChecked(null)
    shownAt.current = Date.now()
    if (say) sayItem(it)
  }, [])

  const next = useCallback(async (say = false) => {
    const fresh = await loadQueue()
    setQ(fresh)
    // Avoid showing the same card twice in a row when something else is waiting.
    let qi = fresh.items[0]
    if (qi && fresh.items.length > 1 && itemKey(qi) === lastId.current) qi = fresh.items[1]
    if (!qi) { setCard(null); setItem(null); return }
    await show(qi.kind === 'card' ? qi.card : cardFor(qi.itemType, qi.itemId), say)
  }, [show])

  /**
   * Runs on opening, when content changes, and on coming back from another page.
   * A card already in view stays as it was (answer shown, exercise checked)
   * unless it was studied, paused or deleted meanwhile.
   */
  const inView = useRef<SrsCard | null>(null)
  useEffect(() => { inView.current = started ? card : null }, [started, card])
  const refresh = useCallback(async () => {
    const c = inView.current
    if (!c) return next()
    const [now, it] = await Promise.all([db.cards.get(c.id), loadItem(c)])
    if (!it || now?.suspended || (now?.last_review ?? 0) !== (c.last_review ?? 0)) return next()
    setItem(it)
    setQ(await loadQueue())
  }, [next])
  useEffect(() => { refresh() }, [refresh, contentCount])

  const inSession = started && !!card && !!item
  useEffect(() => {
    document.documentElement.classList.toggle('focus-mode', inSession)
    return () => document.documentElement.classList.remove('focus-mode')
  }, [inSession])

  async function rate(g: Grade) {
    if (!card || busy) return
    setBusy(true)
    try {
      const u = await answer(card, g, Date.now() - shownAt.current)
      setUndo({ u, cardId: card.id })
      await next(true)
    } finally { setBusy(false) }
  }

  async function doUndo() {
    if (!undo) return
    await undoAnswer(undo.u, undo.cardId)
    setUndo(null)
    const [type, ...rest] = undo.cardId.split(':')
    const restored = (await db.cards.get(undo.cardId)) ?? cardFor(type as ItemType, rest.join(':'))
    setQ(await loadQueue())
    await show(restored, false)
  }

  if (!q) return null
  const total = q.fresh + q.learning + q.review

  if (!started || !card || !item) {
    return (
      <>
        <PageHeader eyebrow="Lặp lại ngắt quãng" title="Ôn tập" />
        <div className="card card-lilac p-6 text-center">
          {total > 0 && card ? (
            <>
              <p className="text-6xl font-light">{total}</p>
              <p className="text-sm text-stone-500 dark:text-slate-400">thẻ cần học bây giờ</p>
              <div className="mt-3"><Counts q={q} /></div>
              <button
                className="mt-5 w-full btn-dark py-3.5"
                onClick={() => { setStarted(true); sayItem(item) }}
              >
                {started ? 'Tiếp tục' : 'Bắt đầu'}
              </button>
            </>
          ) : (
            <>
              <p className="text-4xl">🎉</p>
              <p className="mt-2 font-medium">Xong bài hôm nay!</p>
              <p className="mt-1 text-sm text-stone-500 dark:text-slate-400">
                Hôm nay: {q.doneToday} lượt · {q.newDone} từ mới · {q.newGrammarDone} ngữ pháp mới · {q.reviewsDone} lượt ôn
              </p>
              {q.nextLearningAt && (
                <p className="mt-2 text-sm">Còn thẻ đang học sẽ đến hạn lúc <b>{time(q.nextLearningAt)}</b>.</p>
              )}
              {q.newDone >= settings.newPerDay && (
                <p className="mt-2 text-xs text-stone-500 dark:text-slate-400">
                  Đã đủ {settings.newPerDay} từ mới hôm nay. Có thể đổi giới hạn trong <Link to="/settings" className="underline">Cài đặt</Link>.
                </p>
              )}
              {undo && <button className="mt-3 text-sm text-red-600 underline dark:text-red-400" onClick={doUndo}>↶ Hoàn tác lượt vừa rồi</button>}
            </>
          )}
        </div>
        <p className="mt-3 text-center text-xs text-stone-500 dark:text-slate-400">
          Giới hạn mỗi ngày: {settings.newPerDay} từ mới · {settings.grammarNewPerDay} ngữ pháp mới · {settings.reviewsPerDay} lượt ôn (ngày mới bắt đầu lúc {settings.dayStartHour}:00)
        </p>
      </>
    )
  }

  const isNew = card.state === 0
  const top = (
    <>
      <div className="flex items-center justify-between pb-2 pt-4 text-sm">
        <button className="text-stone-500 dark:text-slate-400" onClick={() => setStarted(false)}>✕ Dừng</button>
        <Counts q={q} />
        <button className="text-stone-500 disabled:opacity-30 dark:text-slate-400" disabled={!undo} onClick={doUndo} aria-label="Hoàn tác">↶</button>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/60 dark:bg-white/10">
        <div className="h-full rounded-full bg-stone-900 transition-all dark:bg-slate-100" style={{ width: `${Math.min(100, (q.doneToday / Math.max(1, q.goal)) * 100)}%` }} />
      </div>
    </>
  )

  if (item.kind === 'grammar') {
    const g = item.g
    const ex = pickExercise(g, card.reps)
    const showLesson = isNew && !lessonDone
    return (
      <div className="flex min-h-full flex-col pb-4">
        {top}
        <div className="card flex flex-1 flex-col p-5">
          <div className="mb-3 flex items-center gap-2">
            <span className="rounded-full bg-[#d8d0e8] px-2.5 py-1 text-xs font-medium text-violet-700 dark:bg-violet-950 dark:text-violet-300">
              {isNew ? 'Ngữ pháp mới' : 'Ngữ pháp'}
            </span>
            <span className="truncate text-sm font-medium">{g.title}</span>
          </div>
          {showLesson ? (
            <>
              <p className="text-xs font-medium uppercase tracking-wide text-stone-400">Cấu trúc</p>
              <p className="mt-1 text-lg font-medium">{g.pattern}</p>
              <p className="mt-3 text-sm leading-relaxed">{g.explanation}</p>
              <div className="mt-4 space-y-2">
                {g.examples.slice(0, 2).map((e) => (
                  <div key={e.zh} className="rounded-2xl bg-white/60 p-3.5 dark:bg-white/5">
                    <div className="flex items-start gap-2">
                      <p className="hanzi min-w-0 flex-1 text-lg">{e.zh}</p>
                      <SpeakButton text={e.zh} size="sm" />
                    </div>
                    {e.pinyin && <p className="text-sm text-stone-500 dark:text-slate-400">{e.pinyin}</p>}
                    <ExampleTranslations e={e} showSource={false} />
                  </div>
                ))}
              </div>
            </>
          ) : ex ? (
            <ExerciseView key={card.id + card.reps} exercise={ex} seed={card.id + card.reps} onChecked={setChecked} />
          ) : null}
          {checked !== null && (
            <Link to={`/grammar/${g.id}`} className="mt-3 inline-block text-sm text-red-600 underline dark:text-red-400">Xem lại bài ngữ pháp</Link>
          )}
        </div>
        <div className="above-tabbar sticky z-10 mt-3 rounded-[2rem] bg-white/55 p-1.5 shadow-[0_12px_30px_-12px_rgba(30,60,110,0.45)] ring-1 ring-white backdrop-blur-xl dark:bg-slate-900/70 dark:ring-white/10">
          {showLesson ? (
            <button className="w-full btn-dark py-4" onClick={() => setLessonDone(true)}>
              Làm bài tập
            </button>
          ) : checked !== null ? (
            <>
              {!checked && <p className="mb-2 text-center text-xs text-stone-500 dark:text-slate-400">Làm sai thì nên chọn “Quên” để ôn lại sớm.</p>}
              <GradeButtons card={card} busy={busy} onRate={rate} suggest={checked ? undefined : 1} />
            </>
          ) : null}
        </div>
      </div>
    )
  }

  const word = item.word
  const meanings = wordMeanings(word)
  const typedOk = typed ? checkMeaning(typed, meanings.join('; ') || word.meaningEn || '') : null

  return (
    <div className="flex min-h-full flex-col pb-4">
      {top}

      <div className="card flex flex-1 flex-col items-center p-6 text-center">
        {isNew && <span className="mb-2 rounded-full bg-sky-100 px-2.5 py-1 text-xs font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-300">Từ mới</span>}
        <ToneHanzi hanzi={word.hanzi} pinyin={word.pinyin} className="text-7xl leading-tight" />
        <TonePinyin pinyin={word.pinyin} className="mt-2 text-2xl" />
        <div className="mt-3"><SpeakButton text={word.hanzi} size="lg" /></div>
        <div className="mt-2 w-full"><NoVoiceNote /></div>

        {settings.typingAnswer && !revealed && (
          <form className="mt-5 w-full" onSubmit={(e) => { e.preventDefault(); setRevealed(true) }}>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Gõ nghĩa tiếng Việt (tuỳ chọn)…"
              className="w-full rounded-full bg-white/70 px-5 py-3.5 text-center text-base outline-none ring-1 ring-white dark:bg-white/10 dark:ring-white/10"
              autoComplete="off"
            />
          </form>
        )}

        {revealed && (
          <div className="mt-5 w-full border-t border-stone-100 pt-4 dark:border-slate-800">
            {typedOk !== null && (
              <p className={`mb-2 text-sm font-medium ${typedOk ? 'text-green-600' : 'text-rose-600'}`}>
                {typedOk ? '✓ Đúng' : `✗ Bạn gõ: “${typed}”`}
              </p>
            )}
            <PosBadges pos={word.pos} className="mb-1.5" />
            <p className="text-xl">{meanings[0] || word.meaningEn}</p>
            {meanings.length > 1 && (
              <p className="mt-1 text-sm font-light text-stone-600 dark:text-slate-300">
                {meanings.slice(1, 5).map((m, i) => <span key={i}>{i > 0 && ' · '}<span className="text-stone-400">{i + 2}.</span> {m}</span>)}
              </p>
            )}
            {word.meaningVi && word.meaningEn && <p className="mt-1 text-sm italic text-stone-500 dark:text-slate-400">{word.meaningEn}</p>}
            {word.examples[0] && (
              <div className="mt-4 rounded-2xl bg-white/60 p-3.5 dark:bg-white/5 text-left dark:bg-slate-800/60">
                <p className="hanzi text-lg">{word.examples[0].zh}</p>
                <p className="text-sm text-stone-500 dark:text-slate-400">{word.examples[0].pinyin}</p>
                <ExampleTranslations e={word.examples[0]} showSource={false} />
              </div>
            )}
            <WordGrammarBrief w={word} />
            <Link to={`/word/${word.id}`} className="mt-3 inline-block text-sm text-red-600 underline dark:text-red-400">Xem chi tiết từ</Link>
          </div>
        )}
      </div>

      <div className="above-tabbar sticky z-10 mt-3 rounded-[2rem] bg-white/55 p-1.5 shadow-[0_12px_30px_-12px_rgba(30,60,110,0.45)] ring-1 ring-white backdrop-blur-xl dark:bg-slate-900/70 dark:ring-white/10">
        {!revealed ? (
          <button className="w-full btn-dark py-4" onClick={() => setRevealed(true)}>
            Hiện đáp án
          </button>
        ) : (
          <GradeButtons card={card} busy={busy} onRate={rate} />
        )}
      </div>
    </div>
  )
}
