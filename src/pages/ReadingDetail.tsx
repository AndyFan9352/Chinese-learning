import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { SavedToggle } from '../components/BookmarkButton'
import Button from '../components/Button'
import Modal from '../components/Modal'
import { BackButton, useGoBack } from '../components/PageStack'
import { NoVoiceNote, SlowChip } from '../components/SpeakButton'
import { takeSnapshot } from '../db/backup'
import { db } from '../db/db'
import { deleteReading, finishReading, isRight, readingAudio } from '../db/readings'
import type { LessonAudio, Reading, ReadingQuestion, ReadingResult } from '../db/types'
import { READING_POINTS } from '../lib/stats'
import { readingAnswers, saveReadingAnswers } from '../lib/unfinished'
import { useLessonVoice, type LessonVoice } from './useLessonVoice'

function useToggle(key: string, initial: boolean): [boolean, () => void] {
  const [on, setOn] = useState(() => (localStorage.getItem(key) ?? String(initial)) === 'true')
  return [on, () => { localStorage.setItem(key, String(!on)); setOn(!on) }]
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-400">{title}</p>
      {children}
    </section>
  )
}

const SPEAKER_COLORS = ['text-sky-700 dark:text-sky-300', 'text-rose-700 dark:text-rose-300', 'text-amber-700 dark:text-amber-300', 'text-emerald-700 dark:text-emerald-300']

function Text({ r, showPinyin, showVi, voice }: { r: Reading; showPinyin: boolean; showVi: boolean; voice: LessonVoice }) {
  const speakers = [...new Set(r.lines.map((l) => l.speaker).filter(Boolean))] as string[]
  return (
    <div className="space-y-3">
      {r.lines.map((l, i) => (
        <button key={i} type="button" onClick={() => voice.say(i, voice.slow)} className="block w-full rounded-2xl px-1 py-0.5 text-left active:bg-white/60 dark:active:bg-white/5">
          {l.speaker && (
            <span className={`block text-xs font-medium ${SPEAKER_COLORS[speakers.indexOf(l.speaker) % SPEAKER_COLORS.length]}`}>
              <span className="hanzi">{l.speaker}</span>{showPinyin && l.speakerPinyin && <span className="ml-1 font-light">{l.speakerPinyin}</span>}
            </span>
          )}
          <span className="hanzi block text-xl leading-relaxed">{l.zh}</span>
          {showPinyin && l.pinyin && <span className="block text-sm text-stone-500 dark:text-slate-400">{l.pinyin}</span>}
          {showVi && l.vi && <span className="block text-sm font-light text-stone-700 dark:text-slate-300">{l.vi}</span>}
        </button>
      ))}
    </div>
  )
}

function KeyWords({ words }: { words: string[] }) {
  const found = useLiveQuery(async () => {
    const rows = await db.words.where('hanzi').anyOf(words).toArray()
    return words.map((h) => rows.find((w) => w.hanzi === h)).filter((w) => !!w)
  }, [words.join()])
  if (!found?.length) return null
  return (
    <Section title="Từ vựng trọng tâm">
      <ul className="grid grid-cols-2 gap-2">
        {found.map((w) => (
          <li key={w.id}>
            <Link to={`/word/${w.id}`} className="block rounded-2xl bg-white/60 px-3 py-2 active:bg-white dark:bg-white/5">
              <span className="hanzi text-lg">{w.hanzi}</span>
              <span className="ml-1.5 text-xs text-stone-500 dark:text-slate-400">{w.pinyin}</span>
              <span className="block truncate text-xs font-light text-stone-600 dark:text-slate-300">{w.meaningVi}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function KeyGrammar({ ids }: { ids: string[] }) {
  const points = useLiveQuery(() => db.grammar.bulkGet(ids), [ids.join()])
  const list = points?.filter((g) => !!g)
  if (!list?.length) return null
  return (
    <Section title="Ngữ pháp trọng tâm">
      <ul className="space-y-2">
        {list.map((g) => (
          <li key={g.id}>
            <Link to={`/grammar/${g.id}`} className="flex items-center gap-2 rounded-2xl bg-white/60 px-3 py-2.5 active:bg-white dark:bg-white/5">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{g.title}</span>
                <span className="hanzi block truncate text-xs text-stone-500 dark:text-slate-400">{g.pattern}</span>
              </span>
              <span className="text-stone-300">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function choiceCls(q: ReadingQuestion, value: number | boolean, given: number | boolean | undefined, checked: boolean) {
  const picked = given === value
  if (checked && value === q.answer) return 'bg-green-100 text-green-900 ring-green-300 dark:bg-green-950 dark:text-green-200 dark:ring-green-800'
  if (checked && picked) return 'bg-rose-100 text-rose-900 ring-rose-300 dark:bg-rose-950 dark:text-rose-200 dark:ring-rose-800'
  if (picked) return 'bg-stone-900 text-white ring-stone-900 dark:bg-slate-100 dark:text-slate-900'
  return 'bg-white/70 ring-white dark:bg-white/5 dark:ring-white/10'
}

function Questions({ r, showVi, last }: { r: Reading; showVi: boolean; last?: ReadingResult }) {
  const [answers, setAnswers] = useState(() => readingAnswers(r.id))
  const [result, setResult] = useState<{ res: ReadingResult; counted: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const top = useRef<HTMLDivElement>(null)
  if (!r.questions.length) return null
  const checked = !!result
  const set = (i: number, v: number | boolean) => {
    if (checked) return
    const next = Object.assign([...answers], { [i]: v })
    setAnswers(next)
    saveReadingAnswers(r.id, next)
  }
  const answered = r.questions.filter((_, i) => answers[i] !== undefined).length

  async function submit() {
    setBusy(true)
    try {
      const day = (await db.readingResults.where('readingId').equals(r.id).toArray()).map((x) => x.day)
      const res = await finishReading(r, answers)
      saveReadingAnswers(r.id, [])
      setResult({ res, counted: !day.includes(res.day) })
      top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } finally { setBusy(false) }
  }

  return (
    <div ref={top} className="scroll-mt-4">
      <Section title={`Câu hỏi đọc hiểu · ${r.questions.length} câu`}>
        {result && (
          <div className={`mb-3 rounded-2xl p-4 text-center ${result.res.correct === result.res.total ? 'card-lilac' : 'bg-white/60 dark:bg-white/5'}`}>
            <p className="text-3xl font-light">{result.res.correct}/{result.res.total}</p>
            <p className="mt-1 text-sm font-light">
              {result.res.correct === result.res.total ? 'Xuất sắc! Đúng hết rồi 🎉' : 'Xem lại các câu sai bên dưới nhé.'}
            </p>
            {result.counted && <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">+{READING_POINTS} vào mục tiêu hôm nay</p>}
          </div>
        )}
        {!result && last && (
          <p className="mb-3 text-xs text-stone-500 dark:text-slate-400">Lần trước: đúng {last.correct}/{last.total} · {last.day.slice(8, 10)}/{last.day.slice(5, 7)}</p>
        )}
        <ol className="space-y-4">
          {r.questions.map((q, i) => (
            <li key={i}>
              <p className="text-sm">
                <span className="mr-1 text-stone-400">{i + 1}.</span>
                {q.type === 'tf' && <span className="mr-1 rounded-full bg-white/70 px-2 py-0.5 text-[11px] text-stone-500 dark:bg-white/10">Đúng hay sai?</span>}
                <span className="hanzi text-base">{q.zh}</span>
              </p>
              {showVi && q.vi && <p className="text-xs font-light text-stone-500 dark:text-slate-400">{q.vi}</p>}
              <div className={`mt-2 grid gap-2 ${q.type === 'tf' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {(q.type === 'tf' ? [true, false] : q.options!.map((_, k) => k)).map((v) => (
                  <button
                    key={String(v)}
                    type="button"
                    onClick={() => set(i, v)}
                    className={`rounded-2xl px-4 py-2.5 text-left ring-1 ${choiceCls(q, v, answers[i], checked)}`}
                  >
                    {q.type === 'tf' ? (v ? 'Đúng ✓' : 'Sai ✗') : <span className="hanzi">{q.options![v as number]}</span>}
                  </button>
                ))}
              </div>
              {checked && !isRight(q, answers[i]) && answers[i] === undefined && <p className="mt-1 text-xs text-rose-600">Chưa trả lời</p>}
            </li>
          ))}
        </ol>
        {checked ? (
          <Button className="mt-4" onClick={() => { setAnswers([]); setResult(null) }}>Làm lại</Button>
        ) : (
          <Button variant="primary" className="mt-4" disabled={busy} onClick={submit}>
            Nộp bài{answered < r.questions.length ? ` (${answered}/${r.questions.length})` : ''}
          </Button>
        )}
      </Section>
    </div>
  )
}

export default function ReadingDetail() {
  const { id = '' } = useParams()
  const { backPast } = useGoBack()
  const r = useLiveQuery(async () => (await db.readings.get(id)) ?? null, [id])
  const last = useLiveQuery(async () => (await db.readingResults.where('readingId').equals(id).toArray()).sort((a, b) => b.doneAt - a.doneAt)[0], [id])
  const [showPinyin, togglePinyin] = useToggle('readingPinyin', true)
  const [showVi, toggleVi] = useToggle('readingVi', false)
  const [audio, setAudio] = useState<LessonAudio>()
  const texts = useMemo(() => r?.lines.map((l) => l.zh) ?? [], [r])
  const voice = useLessonVoice(texts, audio)
  const [confirm, setConfirm] = useState(false)
  useEffect(() => {
    let live = true
    if (r) void readingAudio(r).then((a) => { if (live) setAudio(a) })
    return () => { live = false }
  }, [r])
  if (r === undefined) return null
  if (!r) return <p className="p-4">Không tìm thấy bài đọc này.</p>

  return (
    <>
      <div className="flex items-center justify-between pt-4">
        <BackButton fallback="/reading" />
        <span className="flex items-center gap-3 text-sm">
          {r.source === 'user' && (
            <>
              <Link to={`/reading/${r.id}/edit`} className="text-stone-600 dark:text-slate-300">Sửa</Link>
              <button type="button" className="text-rose-600 dark:text-rose-400" onClick={() => setConfirm(true)}>Xoá</button>
            </>
          )}
          <SavedToggle type="reading" itemId={r.id} />
        </span>
      </div>
      <header className="pb-4 pt-5">
        <p className="label">{r.source === 'user' ? 'Bài của bạn' : `HSK ${r.hsk} · Bài ${r.order}`}{r.hsk && r.source === 'user' ? ` · HSK ${r.hsk}` : ''}</p>
        <h1 className="mt-1 text-[32px] font-light leading-tight tracking-tight">{r.topic}</h1>
        <p className="hanzi mt-1 text-xl text-stone-600 dark:text-slate-300">{r.title}</p>
      </header>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={togglePinyin} className={`chip ${showPinyin ? 'chip-on' : ''}`}>Pinyin</button>
          <button type="button" onClick={toggleVi} className={`chip ${showVi ? 'chip-on' : ''}`}>Tiếng Việt</button>
          {voice.recorded && <SlowChip voice={voice} />}
          <button type="button" onClick={() => voice.toggleAll()} className="btn-soft ml-auto px-4 py-1.5 text-sm">{voice.all ? '■ Dừng' : '🔊 Nghe cả bài'}</button>
        </div>
        {!voice.recorded && <NoVoiceNote />}
        <section className="card p-4">
          <Text r={r} showPinyin={showPinyin} showVi={showVi} voice={voice} />
          <p className="mt-3 text-[11px] font-light text-stone-400">Chạm vào một câu để nghe câu đó.</p>
        </section>
        <Questions key={r.id + r.updatedAt} r={r} showVi={showVi} last={last} />
        <KeyWords words={r.keyWords} />
        <KeyGrammar ids={r.grammar} />
        {r.source === 'builtin' && (
          <p className="px-2 pb-2 text-[11px] font-light text-stone-400">Bài đọc do ứng dụng biên soạn, theo thứ tự chủ đề luyện đọc HSK.</p>
        )}
      </div>

      {confirm && (
        <Modal title="Xoá bài đọc này?" onClose={() => setConfirm(false)}>
          <p className="text-sm font-light">Bài đọc và điểm các lần làm sẽ bị xoá. Một bản sao lưu tự động vẫn được giữ trong Cài đặt.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button onClick={() => setConfirm(false)}>Huỷ</Button>
            <Button variant="danger" onClick={async () => { await takeSnapshot('Trước khi xoá bài đọc'); await deleteReading(r.id); backPast(`/reading/${r.id}`, '/reading') }}>Xoá</Button>
          </div>
        </Modal>
      )}
    </>
  )
}
