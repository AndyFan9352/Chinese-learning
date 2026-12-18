import { useState } from 'react'
import { POS_LABELS, posAbbrs, posName } from '../lib/pos'

/** Word-type labels such as "dt · đgt". */
export default function PosBadges({ pos, className = '' }: { pos?: string[]; className?: string }) {
  const list = posAbbrs(pos)
  if (!list.length) return null
  return (
    <span className={`inline-flex gap-1 ${className}`}>
      {list.map((a) => (
        <abbr key={a} title={posName(a)} className="rounded-md bg-sky-100/80 px-1.5 py-px text-[11px] font-medium text-sky-700 no-underline dark:bg-sky-950 dark:text-sky-300">
          {a}
        </abbr>
      ))}
    </span>
  )
}

/** Tap-to-open list of what each label means. */
export function PosLegend() {
  const [open, setOpen] = useState(false)
  return (
    <div className="text-xs">
      <button type="button" onClick={() => setOpen(!open)} className="text-stone-500 underline decoration-dotted dark:text-slate-400">
        {open ? 'Ẩn chú thích từ loại' : 'dt, đgt… là gì?'}
      </button>
      {open && (
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 rounded-2xl bg-white/60 p-3 dark:bg-white/5">
          {POS_LABELS.map(({ abbr, name }) => (
            <div key={abbr} className="flex gap-2">
              <dt className="w-8 font-medium text-sky-700 dark:text-sky-300">{abbr}</dt>
              <dd className="font-light">{name}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
