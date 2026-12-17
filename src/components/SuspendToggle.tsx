export default function SuspendToggle({ suspended, onChange, what }: { suspended: boolean; onChange: (v: boolean) => void; what: string }) {
  return (
    <label className="card flex items-center justify-between gap-3 p-4">
      <span>
        <span className="block text-sm">Tạm ngừng ôn {what}</span>
        <span className="block text-xs font-light text-stone-500 dark:text-slate-400">Không xuất hiện khi ôn tập. Tiến độ vẫn được giữ.</span>
      </span>
      <input type="checkbox" checked={suspended} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-stone-900 dark:accent-slate-100" />
    </label>
  )
}
