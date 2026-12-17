const LABEL = ['', 'hiếm gặp', 'ít gặp', 'thông dụng', 'phổ biến', 'rất phổ biến']

export default function Stars({ n: raw = 1, showLabel = false }: { n?: number; showLabel?: boolean }) {
  const n = Math.min(5, Math.max(1, Math.round(raw) || 1))
  return (
    <span className="whitespace-nowrap text-amber-500" title={LABEL[n]} aria-label={`${n}/5 sao: ${LABEL[n]}`}>
      {'★'.repeat(n)}
      <span className="text-stone-300 dark:text-slate-600">{'★'.repeat(5 - n)}</span>
      {showLabel && <span className="ml-1 text-stone-500 dark:text-slate-400">{LABEL[n]}</span>}
    </span>
  )
}
