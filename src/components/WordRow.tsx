import { Link } from 'react-router-dom'
import type { SrsCard, Word } from '../db/types'
import MemoryBadge from './MemoryBadge'
import { ToneHanzi, TonePinyin } from './Pinyin'
import SpeakButton from './SpeakButton'
import Stars from './Stars'

export default function WordRow({ w, card }: { w: Word; card?: SrsCard }) {
  return (
    <li className="border-b border-stone-100 last:border-0 dark:border-slate-800">
      <Link to={`/word/${w.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-stone-50 dark:active:bg-slate-800">
        <ToneHanzi hanzi={w.hanzi} pinyin={w.pinyin} className="min-w-14 text-2xl" />
        <span className="min-w-0 flex-1">
          <TonePinyin pinyin={w.pinyin} className="block text-sm" />
          <span className="block truncate text-sm text-stone-600 dark:text-slate-300">{w.meaningVi || w.meaningEn}</span>
          <span className="mt-0.5 flex items-center gap-2 text-[11px]">
            <Stars n={w.freq} />
            {card && <MemoryBadge card={card} compact />}
          </span>
        </span>
        <SpeakButton text={w.hanzi} size="sm" />
      </Link>
    </li>
  )
}
