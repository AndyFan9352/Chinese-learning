import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../db/db'
import type { GrammarPoint, Word, WordPattern } from '../db/types'
import { loadWordPatterns } from '../db/wordPatterns'
import { speak } from '../lib/tts'
import { relatedGrammar, type GrammarLink } from '../lib/wordGrammar'

const NONE: WordPattern[] = []

function useWordGrammar(w: Word) {
  const [all, setAll] = useState<Record<string, WordPattern[]> | null>(null)
  useEffect(() => {
    let live = true
    loadWordPatterns().then((p) => live && setAll(p)).catch(() => live && setAll({}))
    return () => { live = false }
  }, [])
  const links = useLiveQuery(async () => {
    const own = await db.grammar.where('source').equals('user').toArray()
    const found = relatedGrammar(w, own)
    const points = await db.grammar.bulkGet(found.map((l) => l.id))
    return found.flatMap((l, i) => (points[i] ? [{ ...l, g: points[i] }] : []))
  }, [w])
  const patterns = all && Object.hasOwn(all, w.hanzi) ? all[w.hanzi] : NONE
  return useMemo(() => (all && links ? { patterns, links } : null), [all, links, patterns])
}

function reason(l: GrammarLink, hanzi: string) {
  if (l.kind === 'direct') return <><span className="hanzi">{hanzi}</span> nằm trong cấu trúc này</>
  if (l.kind === 'example') return <>Trong câu: <span className="hanzi">{l.example!.zh}</span></>
  return <>Cách dùng {l.type}</>
}

function LinkRow({ l, g, hanzi }: { l: GrammarLink; g: GrammarPoint; hanzi: string }) {
  return (
    <Link to={`/grammar/${g.id}`} className="flex items-center gap-2 rounded-2xl bg-white/60 px-3 py-2.5 active:bg-white dark:bg-white/5">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{g.title}</span>
        <span className="hanzi block truncate text-xs text-stone-500 dark:text-slate-400">{g.pattern}</span>
        <span className="mt-0.5 block truncate text-xs font-light text-sky-700 dark:text-sky-300">{reason(l, hanzi)}</span>
      </span>
      {g.hsk && <span className="shrink-0 text-xs text-stone-500 dark:text-slate-400">HSK {g.hsk}</span>}
      <span className="text-stone-300">›</span>
    </Link>
  )
}

/** Word page: how this word is used, then the grammar lessons it belongs to. */
export default function WordGrammar({ w }: { w: Word }) {
  const data = useWordGrammar(w)
  if (!data || (!data.patterns.length && !data.links.length)) return null
  return (
    <div className="card p-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-400">Ngữ pháp liên quan</p>
      {data.patterns.length > 0 && (
        <ul className="mb-3 space-y-4">
          {data.patterns.map((p) => (
            <li key={p.pattern}>
              <p className="font-medium">{p.pattern}</p>
              <p className="mt-0.5 text-sm font-light text-stone-700 dark:text-slate-300">{p.note}</p>
              <button type="button" onClick={() => speak(p.example.zh)} className="mt-2 block w-full rounded-2xl bg-white/60 px-3 py-2 text-left active:bg-white dark:bg-white/5">
                <span className="hanzi block text-lg">{p.example.zh}</span>
                <span className="block text-sm text-stone-500 dark:text-slate-400">{p.example.pinyin}</span>
                <span className="block text-sm font-light text-stone-700 dark:text-slate-300">{p.example.vi}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {data.links.length > 0 && (
        <>
          {data.patterns.length > 0 && <p className="label mb-1.5">Bài ngữ pháp</p>}
          <div className="space-y-2">
            {data.links.map((l) => <LinkRow key={l.id} l={l} g={l.g} hanzi={w.hanzi} />)}
          </div>
        </>
      )}
    </div>
  )
}

/** Back of a review card: the first pattern and up to two lessons, kept short. */
export function WordGrammarBrief({ w }: { w: Word }) {
  const data = useWordGrammar(w)
  if (!data || (!data.patterns.length && !data.links.length)) return null
  const p = data.patterns[0]
  return (
    <div className="mt-3 rounded-2xl bg-white/60 p-3.5 text-left dark:bg-white/5">
      <p className="label">Ngữ pháp</p>
      {p && (
        <>
          <p className="mt-1 font-medium">{p.pattern}</p>
          <p className="text-sm font-light text-stone-600 dark:text-slate-300">{p.note}</p>
        </>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {data.links.slice(0, 2).map((l) => (
          <Link key={l.id} to={`/grammar/${l.id}`} className="rounded-full bg-white/80 px-3 py-1.5 text-xs ring-1 ring-stone-200 active:bg-white dark:bg-white/10 dark:ring-slate-700">{l.g.title} ›</Link>
        ))}
      </div>
    </div>
  )
}
