import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router-dom'
import MemoryBadge from '../components/MemoryBadge'
import { ToneHanzi, TonePinyin } from '../components/Pinyin'
import SpeakButton, { NoVoiceNote } from '../components/SpeakButton'
import Stars from '../components/Stars'
import StrokeOrder from '../components/StrokeOrder'
import { db } from '../db/db'
import { addWordToStudy } from '../db/review'
import { setSuspended } from '../db/edit'
import SuspendToggle from '../components/SuspendToggle'
import PosBadges, { PosLegend } from '../components/PosBadges'
import { wordMeanings } from '../lib/pos'

const HAN = /\p{Script=Han}/u


function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-400">{title}</p>
      {children}
    </div>
  )
}

export default function WordDetail() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const w = useLiveQuery(() => db.words.get(id), [id])
  const card = useLiveQuery(() => db.cards.get(`word:${id}`), [id])
  const parts = useLiveQuery(async () => {
    if (!w) return []
    const chars = [...w.hanzi].filter((c) => HAN.test(c))
    if (chars.length < 2) return []
    const found = await db.words.where('hanzi').anyOf(chars).toArray()
    return chars.map((c) => ({ c, word: found.find((f) => f.hanzi === c) }))
  }, [w?.hanzi])

  if (w === undefined) return null
  if (!w) return <p className="p-4">Không tìm thấy từ này.</p>
  const meanings = wordMeanings(w)

  return (
    <>
      <div className="pb-2 pt-4">
        <div className="flex items-center justify-between">
          <button onClick={() => (history.length > 1 ? nav(-1) : nav('/vocab'))} className="text-sm text-red-600 dark:text-red-400">
            ‹ Quay lại
          </button>
          <Link to={`/word/${w.id}/edit`} className="btn-soft px-4 py-2 text-sm">✎ Sửa</Link>
        </div>
      </div>
      <div className="space-y-3">
        <div className="card p-5">
          <div className="flex items-start justify-between gap-3">
            <ToneHanzi hanzi={w.hanzi} pinyin={w.pinyin} className="text-6xl leading-tight" />
            <SpeakButton text={w.hanzi} size="lg" />
          </div>
          <TonePinyin pinyin={w.pinyin} className="mt-1 block text-2xl" />
          <PosBadges pos={w.pos} className="mt-3" />
          {meanings.length > 1 ? (
            <ol className="mt-2 space-y-1">
              {meanings.map((m, i) => (
                <li key={i} className="flex gap-2.5 text-lg">
                  <span className="mt-1 w-4 shrink-0 text-sm text-stone-400">{i + 1}.</span>
                  <span className={i === 0 ? '' : 'font-light'}>{m}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-lg">{meanings[0] || <span className="italic">{w.meaningEn}</span>}</p>
          )}
          {w.meaningVi && w.meaningEn && <p className="mt-1 text-sm italic text-stone-500 dark:text-slate-400">EN: {w.meaningEn}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            {w.hsk && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">HSK {w.hsk}</span>}
            <MemoryBadge card={card} />
            {card === undefined && (
              <button onClick={() => addWordToStudy(w.id)} className="rounded-full bg-stone-900 px-3 py-1 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900">
                + Học từ này trước
              </button>
            )}
            {card?.state === 0 && <span className="text-xs text-sky-600 dark:text-sky-400">Sẽ học trong lượt từ mới tới</span>}
            <Stars n={w.freq} showLabel />
          </div>
          {!!w.classifiers?.length && (
            <p className="mt-2 text-sm">Lượng từ: <span className="hanzi">{w.classifiers.join('、')}</span></p>
          )}
          {!!w.tags.length && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {w.tags.map((t) => (
                <Link key={t} to={`/vocab?tag=${encodeURIComponent(t)}`} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs dark:bg-slate-800">#{t}</Link>
              ))}
            </div>
          )}
          {!!w.pos?.length && <div className="mt-3"><PosLegend /></div>}
          <div className="mt-3"><NoVoiceNote /></div>
        </div>

        <Section title="Thứ tự nét">
          <StrokeOrder hanzi={w.hanzi} />
        </Section>

        {!!parts?.length && (
          <Section title="Phân tích từng chữ">
            <ul className="space-y-2">
              {parts.map(({ c, word }, i) => (
                <li key={i}>
                  {word ? (
                    <Link to={`/word/${word.id}`} className="flex items-center gap-3">
                      <ToneHanzi hanzi={c} pinyin={word.pinyin} className="text-3xl" />
                      <span className="min-w-0 text-sm">
                        <TonePinyin pinyin={word.pinyin} /> <span className="text-stone-600 dark:text-slate-300">{word.meaningVi}</span>
                      </span>
                    </Link>
                  ) : (
                    <Link to={`/search?q=${encodeURIComponent(c)}`} className="flex items-center gap-3">
                      <span className="hanzi text-3xl">{c}</span>
                      <span className="text-sm text-stone-500 dark:text-slate-400">(không phải từ HSK riêng lẻ)</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="Câu ví dụ">
          {w.examples.length ? (
            <ul className="space-y-2">
              {w.examples.map((e, i) => (
                <li key={i} className="flex gap-2 rounded-2xl bg-white/60 p-3.5 dark:bg-white/5">
                  <div className="min-w-0 flex-1">
                    <p className="hanzi text-lg">{e.zh}</p>
                    {e.pinyin && <p className="text-sm text-stone-500 dark:text-slate-400">{e.pinyin}</p>}
                    <p className="text-sm">
                      {e.vi ?? <span className="italic">{e.en}</span>}
                      {e.source?.startsWith('tatoeba:') && (
                        <a href={`https://tatoeba.org/vi/sentences/show/${e.source.slice(8)}`} target="_blank" rel="noreferrer" className="ml-1 text-[10px] text-stone-400 underline">
                          Tatoeba
                        </a>
                      )}
                    </p>
                  </div>
                  <SpeakButton text={e.zh} size="sm" />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-stone-500">Chưa có câu ví dụ.</p>}
        </Section>

        {w.notes && <Section title="Ghi chú"><p className="whitespace-pre-wrap text-sm">{w.notes}</p></Section>}
        <SuspendToggle suspended={!!card?.suspended} onChange={(v) => setSuspended('word', w.id, v)} what="từ này" />
      </div>
    </>
  )
}
