import { Link } from 'react-router-dom'
import type { SrsCard, Word } from '../db/types'
import BookmarkButton from './BookmarkButton'
import MemoryBadge from './MemoryBadge'
import { ToneHanzi, TonePinyin } from './Pinyin'
import SpeakButton from './SpeakButton'
import Stars from './Stars'
import PosBadges from './PosBadges'

export default function WordRow({ w, card, saved }: { w: Word; card?: SrsCard; saved: boolean }) {
  return (
    <li className="border-b border-stone-100 last:border-0 dark:border-slate-800">
      <Link to={`/word/${w.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-white/60 dark:active:bg-white/5">
        <ToneHanzi hanzi={w.hanzi} pinyin={w.pinyin} className="min-w-14 text-2xl" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <TonePinyin pinyin={w.pinyin} className="text-sm" />
            <PosBadges pos={w.pos} />
          </span>
          <span className="block truncate text-sm text-stone-600 dark:text-slate-300">{w.meaningVi || w.meaningEn}</span>
          <span className="mt-0.5 flex items-center gap-2 text-[11px]">
            <Stars n={w.freq} />
            {card && <MemoryBadge card={card} compact />}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          <SpeakButton text={w.hanzi} size="sm" />
          <BookmarkButton type="word" itemId={w.id} on={saved} />
        </span>
      </Link>
    </li>
  )
}
