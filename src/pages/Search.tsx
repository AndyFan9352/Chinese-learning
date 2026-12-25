import { useLiveQuery } from 'dexie-react-hooks'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useGoBack } from '../components/PageStack'
import WordRow from '../components/WordRow'
import { useBookmarks } from '../db/bookmarks'
import { db } from '../db/db'
import { searchWords } from '../lib/search'

export default function Search() {
  const [params, setParams] = useSearchParams()
  const { back } = useGoBack()
  // The box keeps its own text. Binding it to the URL re-renders it late, and a
  // Vietnamese (Telex/VNI) keyboard then types the letters twice: "hhọc".
  const [q, setQ] = useState(() => params.get('q') ?? '')
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(saveTimer.current), [])
  /** Remember the query in the URL, so reloading the app shows the same results. */
  const saveQuery = (text: string) => {
    clearTimeout(saveTimer.current)
    if (text !== (params.get('q') ?? '')) setParams(text ? { q: text } : {}, { replace: true })
  }
  const saved = useBookmarks('word')
  const deferred = useDeferredValue(q)
  const words = useLiveQuery(() => db.words.toArray(), [])
  const cards = useLiveQuery(async () => new Map((await db.cards.where('itemType').equals('word').toArray()).map((c) => [c.itemId, c])), [])
  const results = useMemo(() => (words ? searchWords(words, deferred) : []), [words, deferred])

  return (
    <>
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 px-4 pb-3 pt-4 backdrop-blur-xl">
        <input
          autoFocus
          type="search"
          enterKeyHint="search"
          value={q}
          onChange={(e) => {
            const text = e.target.value
            setQ(text)
            clearTimeout(saveTimer.current)
            saveTimer.current = setTimeout(() => saveQuery(text), 400)
          }}
          placeholder="学习 · xuexi · xue2xi2 · học tập"
          className="card min-w-0 flex-1 px-4 py-3 text-base outline-none placeholder:text-stone-400"
        />
        <button className="text-sm text-red-600 dark:text-red-400" onClick={() => back('/vocab')}>Huỷ</button>
      </div>
      {!q ? (
        <div className="card p-4 text-sm text-stone-600 dark:text-slate-300">
          <p className="font-medium">Bạn có thể tìm bằng:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>Chữ Hán: 学习</li>
            <li>Pinyin có hoặc không dấu: xuéxí, xuexi, xue2 xi2</li>
            <li>Nghĩa tiếng Việt (có hoặc không dấu): học, hoc tap</li>
            <li>Nghĩa tiếng Anh hoặc thẻ: study, #bài 1</li>
          </ul>
        </div>
      ) : results.length === 0 ? (
        <p className="card p-4 text-sm">Không tìm thấy “{q}”.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-stone-500 dark:text-slate-400">{results.length >= 100 ? '100+ kết quả' : `${results.length} kết quả`}</p>
          <ul className="card overflow-hidden">
            {results.map((w) => <WordRow key={w.id} w={w} card={cards?.get(w.id)} saved={saved.has(w.id)} />)}
          </ul>
        </>
      )}
    </>
  )
}
