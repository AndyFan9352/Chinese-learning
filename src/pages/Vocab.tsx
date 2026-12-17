import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import ExampleList from '../components/ExampleList'
import LevelTabs from '../components/LevelTabs'
import PageHeader from '../components/PageHeader'
import { ToneHanzi, TonePinyin } from '../components/Pinyin'
import Stars from '../components/Stars'
import { db } from '../db/db'
import type { Word } from '../db/types'

function WordRow({ w, open, onToggle }: { w: Word; open: boolean; onToggle: () => void }) {
  return (
    <li className="border-b border-stone-100 last:border-0 dark:border-slate-800">
      <button className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={onToggle} aria-expanded={open}>
        <ToneHanzi hanzi={w.hanzi} pinyin={w.pinyin} className="min-w-14 text-2xl" />
        <span className="min-w-0 flex-1">
          <TonePinyin pinyin={w.pinyin} className="block text-sm" />
          <span className="block truncate text-sm text-stone-600 dark:text-slate-300">{w.meaningVi || w.meaningEn}</span>
        </span>
        <span className="text-xs"><Stars n={w.freq} /></span>
      </button>
      {open && (
        <div className="space-y-2 px-4 pb-4 text-sm">
          <p>{w.meaningVi}</p>
          {w.meaningEn && <p className="italic text-stone-500 dark:text-slate-400">EN: {w.meaningEn}</p>}
          {!!w.classifiers?.length && <p>Lượng từ: <span className="hanzi">{w.classifiers.join('、')}</span></p>}
          <p className="text-xs text-stone-500 dark:text-slate-400"><Stars n={w.freq} showLabel /></p>
          <ExampleList examples={w.examples} />
        </div>
      )}
    </li>
  )
}

export default function Vocab() {
  const [level, setLevel] = useState(1)
  const [open, setOpen] = useState<string | null>(null)
  const words = useLiveQuery(() => db.words.where('hsk').equals(level).toArray(), [level])
  const counts = useLiveQuery(async () => ({
    1: await db.words.where('hsk').equals(1).count(),
    2: await db.words.where('hsk').equals(2).count(),
  }), [])
  const sorted = words?.slice().sort((a, b) => a.pinyin.localeCompare(b.pinyin, 'vi'))
  return (
    <>
      <PageHeader title="Từ vựng" sub="HSK 3.0 · cấp 1–2" />
      <LevelTabs levels={[1, 2]} value={level} onChange={(l) => { setLevel(l); setOpen(null) }} counts={counts} />
      {!sorted ? null : sorted.length === 0 ? (
        <p className="card p-4 text-sm">Đang tải dữ liệu HSK… (cần mạng ở lần mở đầu tiên)</p>
      ) : (
        <ul className="card overflow-hidden">
          {sorted.map((w) => (
            <WordRow key={w.id} w={w} open={open === w.id} onToggle={() => setOpen(open === w.id ? null : w.id)} />
          ))}
        </ul>
      )}
      <p className="mt-3 text-center text-xs text-stone-400">Tìm kiếm, trang chi tiết và thứ tự nét: giai đoạn 3</p>
    </>
  )
}
