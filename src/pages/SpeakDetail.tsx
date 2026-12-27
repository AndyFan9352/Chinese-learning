import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import BookmarkButton, { SavedToggle } from '../components/BookmarkButton'
import { BackButton } from '../components/PageStack'
import { ToneHanzi, TonePinyin } from '../components/Pinyin'
import SpeakButton, { NoVoiceNote, SlowChip } from '../components/SpeakButton'
import { useBookmarks } from '../db/bookmarks'
import { speakStarts, speakTexts } from '../db/speaking'
import type { SpeakLesson, SpeakLine } from '../db/types'
import { useLessonVoice, type LessonVoice } from './useLessonVoice'
import { useSpeaking } from './useSpeaking'

type Tab = 'talk' | 'words' | 'grammar'
interface TabProps { l: SpeakLesson; parts: readonly Part[]; voice: LessonVoice }
type Part = 'zh' | 'pinyin' | 'vi'
const PARTS: { id: Part; label: string }[] = [{ id: 'zh', label: 'Chữ Hán' }, { id: 'pinyin', label: 'Pinyin' }, { id: 'vi', label: 'Tiếng Việt' }]

/** Which of the three lines show. Remembered on this device; at least one stays on. */
function useParts() {
  const [parts, setParts] = useState<Part[]>(() => {
    const saved = (localStorage.getItem('speakParts') ?? '').split(',').filter((p) => PARTS.some((x) => x.id === p)) as Part[]
    return saved.length ? saved : ['zh', 'pinyin', 'vi']
  })
  const toggle = (p: Part) => {
    const next = parts.includes(p) ? parts.filter((x) => x !== p) : [...parts, p]
    if (!next.length) return
    localStorage.setItem('speakParts', next.join())
    setParts(next)
  }
  return [parts, toggle] as const
}

function Lines({ line, parts }: { line: SpeakLine; parts: readonly Part[] }) {
  return (
    <>
      {parts.includes('zh') && <span className="hanzi block text-xl leading-relaxed">{line.zh}</span>}
      {parts.includes('pinyin') && <span className="block text-sm text-stone-500 dark:text-slate-400">{line.pinyin}</span>}
      {parts.includes('vi') && <span className="block text-sm font-light text-stone-700 dark:text-slate-300">{line.vi}</span>}
    </>
  )
}

function Conversations({ l, parts, voice }: TabProps) {
  const [at, setAt] = useState(0)
  const c = l.conversations[at]
  const start = speakStarts(l).conversations[at]

  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">
        {l.conversations.map((x, i) => (
          <button key={i} type="button" onClick={() => { voice.stop(); setAt(i) }} className={`chip shrink-0 ${i === at ? 'chip-on' : ''}`}>{i + 1}. {x.title}</button>
        ))}
      </div>
      <section className="card p-4">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-lg font-light">{c.title}</p>
          <button type="button" onClick={() => voice.toggleAll(start, start + c.lines.length - 1)} className="btn-soft shrink-0 px-4 py-1.5 text-sm">{voice.all ? '■ Dừng' : '🔊 Nghe hết'}</button>
        </div>
        <div className="space-y-3">
          {c.lines.map((x, i) => {
            const mine = x.role === 0
            const role = c.roles[x.role]
            return (
              <div key={i} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <span className="mb-1 px-2 text-xs text-stone-500 dark:text-slate-400"><span className="hanzi">{role.zh}</span> · {role.vi}</span>
                <button
                  type="button"
                  onClick={() => voice.say(start + i, voice.slow)}
                  className={`max-w-[88%] rounded-3xl px-4 py-2.5 text-left ring-1 ${mine ? 'rounded-tr-lg bg-sky-100/90 ring-sky-200/70 active:bg-sky-200 dark:bg-sky-950 dark:ring-sky-900' : 'rounded-tl-lg bg-white/80 ring-white active:bg-white dark:bg-white/5 dark:ring-white/10'}`}
                >
                  <Lines line={x} parts={parts} />
                </button>
              </div>
            )
          })}
        </div>
        <p className="mt-4 text-[11px] font-light text-stone-400">Chạm vào một câu để nghe và đọc theo.</p>
      </section>
    </>
  )
}

function Words({ l, parts, voice }: TabProps) {
  const saved = useBookmarks('word')
  const start = speakStarts(l).words
  return (
    <ul className="card overflow-hidden">
      {l.words.map((w, i) => {
        const head = (
          <>
            <ToneHanzi hanzi={w.hanzi} pinyin={w.pinyin} className="text-2xl" />
            <span className="ml-2"><TonePinyin pinyin={w.pinyin} className="text-sm" /></span>
            <span className="block text-sm">{w.vi}</span>
          </>
        )
        return (
          <li key={w.hanzi} className="border-b border-stone-100 px-4 py-3 last:border-0 dark:border-slate-800">
            <div className="flex items-center gap-3">
              {w.wordId ? <Link to={`/word/${w.wordId}`} className="min-w-0 flex-1">{head}</Link> : <div className="min-w-0 flex-1">{head}</div>}
              <SpeakButton text={w.hanzi} size="sm" onSpeak={() => voice.say(start + 2 * i, voice.slow)} />
              {w.wordId ? <BookmarkButton type="word" itemId={w.wordId} on={saved.has(w.wordId)} /> : <span className="-mr-2 w-9" />}
            </div>
            <button type="button" onClick={() => voice.say(start + 2 * i + 1, voice.slow)} className="mt-2 block w-full rounded-2xl bg-white/60 px-3 py-2 text-left active:bg-white dark:bg-white/5">
              <Lines line={w.example} parts={parts} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function Grammar({ l, parts, voice }: TabProps) {
  const starts = speakStarts(l).grammar
  return l.grammar.map((g, k) => (
    <section key={g.pattern} className="card p-4">
      <p className="text-lg font-medium">{g.pattern}</p>
      <p className="text-sm text-stone-600 dark:text-slate-300">{g.meaning}</p>
      <p className="mt-2 text-sm font-light leading-relaxed">{g.note}</p>
      <div className="mt-3 space-y-2">
        {g.examples.map((e, i) => (
          <button key={e.zh} type="button" onClick={() => voice.say(starts[k] + i, voice.slow)} className="block w-full rounded-2xl bg-white/60 px-3 py-2 text-left active:bg-white dark:bg-white/5">
            <Lines line={e} parts={parts} />
          </button>
        ))}
      </div>
    </section>
  ))
}

/** One topic: conversations, words and (when the topic has any) grammar. */
export default function SpeakDetail() {
  const { id = '' } = useParams()
  const { lessons, error } = useSpeaking()
  const [tab, setTab] = useState<Tab>('talk')
  const [parts, toggle] = useParts()
  const l = lessons?.find((x) => x.id === id)
  const texts = useMemo(() => (l ? speakTexts(l) : []), [l])
  const voice = useLessonVoice(texts, l?.audio)
  if (error || (lessons && !l)) return <p className="p-4">Không tìm thấy bài này.</p>
  if (!l) return null
  const tabs: { id: Tab; label: string }[] = [
    { id: 'talk', label: 'Hội thoại' },
    { id: 'words', label: 'Từ vựng' },
    ...(l.grammar.length ? [{ id: 'grammar' as const, label: 'Ngữ pháp' }] : []),
  ]
  return (
    <>
      <div className="flex items-center justify-between pt-4">
        <BackButton fallback="/speak" />
        <SavedToggle type="speak" itemId={l.id} />
      </div>
      <header className="pb-4 pt-3">
        <p className="label">{l.conversations.length} hội thoại · {l.words.length} từ{l.grammar.length ? ` · ${l.grammar.length} ngữ pháp` : ''}</p>
        <h1 className="mt-1 text-[32px] font-light leading-tight tracking-tight">{l.topic}</h1>
        <p className="hanzi mt-1 text-xl text-stone-600 dark:text-slate-300">{l.title}</p>
      </header>
      <div role="tablist" className="mb-3 flex rounded-full bg-white/50 p-1 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => { voice.stop(); setTab(t.id) }} className={`flex-1 rounded-full py-2.5 text-sm ${tab === t.id ? 'bg-stone-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-600 dark:text-slate-300'}`}>{t.label}</button>
        ))}
      </div>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {PARTS.map((p) => (
            <button key={p.id} type="button" aria-pressed={parts.includes(p.id)} onClick={() => toggle(p.id)} className={`chip ${parts.includes(p.id) ? 'chip-on' : ''}`}>{p.label}</button>
          ))}
          {voice.recorded && <SlowChip voice={voice} />}
        </div>
        {!voice.recorded && <NoVoiceNote />}
        {tab === 'talk' ? <Conversations l={l} parts={parts} voice={voice} /> : tab === 'words' ? <Words l={l} parts={parts} voice={voice} /> : <Grammar l={l} parts={parts} voice={voice} />}
      </div>
    </>
  )
}
