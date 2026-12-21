import type { Example } from '../db/types'
import SpeakButton from './SpeakButton'

function SourceTag({ source }: { source?: string }) {
  if (!source?.startsWith('tatoeba:')) return null
  const id = source.slice(8)
  return (
    <a
      href={`https://tatoeba.org/vi/sentences/show/${id}`}
      target="_blank"
      rel="noreferrer"
      className="ml-1 text-[10px] text-stone-400 underline dark:text-slate-500"
    >
      Tatoeba
    </a>
  )
}

/** Translations under a sentence: English first, then Vietnamese (Andy's order). */
export function ExampleTranslations({ e, showSource = true }: { e: Example; showSource?: boolean }) {
  return (
    <>
      {e.en && <p className="text-sm italic text-stone-500 dark:text-slate-400">{e.en}</p>}
      {(e.vi || (showSource && e.source?.startsWith('tatoeba:'))) && (
        <p className="text-sm">
          {e.vi}
          {showSource && <SourceTag source={e.source} />}
        </p>
      )}
    </>
  )
}

export default function ExampleList({ examples }: { examples: Example[] }) {
  if (!examples.length) return <p className="text-sm text-stone-500 dark:text-slate-400">Chưa có câu ví dụ.</p>
  return (
    <ul className="space-y-2">
      {examples.map((e, i) => (
        <li key={i} className="flex gap-2 rounded-2xl bg-white/60 p-3.5 dark:bg-white/5">
          <div className="min-w-0 flex-1">
          <p className="hanzi text-lg">{e.zh}</p>
          {e.pinyin && <p className="text-sm text-stone-500 dark:text-slate-400">{e.pinyin}</p>}
          <ExampleTranslations e={e} />
          </div>
          <SpeakButton text={e.zh} size="sm" />
        </li>
      ))}
    </ul>
  )
}
