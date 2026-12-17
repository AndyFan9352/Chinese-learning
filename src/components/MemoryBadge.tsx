import { memoryInfo } from '../lib/memory'
import type { SrsCard } from '../db/types'

export default function MemoryBadge({ card, compact = false }: { card?: SrsCard | null; compact?: boolean }) {
  const m = memoryInfo(card)
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${m.color}`}>
      {m.label}
      {m.percent !== null && !compact && <span className="opacity-75">· {m.percent}%</span>}
    </span>
  )
}
