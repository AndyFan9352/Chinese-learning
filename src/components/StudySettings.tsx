import { setSetting, useSettings } from '../db/settings'
import type { Settings } from '../db/types'
import Fold from './Fold'

type NumKey = 'newPerDay' | 'grammarNewPerDay' | 'reviewsPerDay' | 'dailyGoal' | 'dayStartHour' | 'backupReminderDays'

const fields: { key: NumKey; label: string; min: number; max: number; suffix?: string }[] = [
  { key: 'newPerDay', label: 'Từ mới mỗi ngày', min: 0, max: 100 },
  { key: 'grammarNewPerDay', label: 'Ngữ pháp mới mỗi ngày', min: 0, max: 10 },
  { key: 'reviewsPerDay', label: 'Lượt ôn tối đa mỗi ngày', min: 10, max: 1000 },
  { key: 'dailyGoal', label: 'Mục tiêu ngày (điểm)', min: 1, max: 500 },
  { key: 'dayStartHour', label: 'Ngày mới bắt đầu lúc', min: 0, max: 12, suffix: 'giờ' },
  { key: 'backupReminderDays', label: 'Nhắc sao lưu sau', min: 1, max: 60, suffix: 'ngày' },
]

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(n)))
}

export default function StudySettings() {
  const s: Settings = useSettings()
  return (
    <Fold icon="学" title="Học tập" summary={`${s.newPerDay} từ mới · ${s.grammarNewPerDay} ngữ pháp · mục tiêu ${s.dailyGoal} điểm · ngày mới ${s.dayStartHour}:00`}>
    <div className="-mx-4 -mb-4 divide-y divide-stone-100 dark:divide-slate-800">
      {fields.map((f) => (
        <label key={f.key} className="flex items-center justify-between gap-3 px-4 py-2">
          <span className="text-sm">{f.label}</span>
          <span className="flex items-center gap-1.5">
            <input
              type="number"
              inputMode="numeric"
              min={f.min}
              max={f.max}
              defaultValue={s[f.key]}
              key={s[f.key]}
              onBlur={(e) => {
                const n = Number(e.target.value)
                const v = Number.isFinite(n) ? clamp(n, f.min, f.max) : s[f.key]
                e.target.value = String(v)
                if (v !== s[f.key]) setSetting(f.key, v)
              }}
              className="w-16 rounded-lg bg-stone-100 px-2 py-1 text-right text-base dark:bg-slate-800"
            />
            {f.suffix && <span className="w-8 text-sm text-stone-500 dark:text-slate-400">{f.suffix}</span>}
          </span>
        </label>
      ))}
      <label className="flex items-center justify-between px-4 py-2.5">
        <span className="text-sm">Gõ đáp án khi ôn (tuỳ chọn)</span>
        <input
          type="checkbox"
          checked={s.typingAnswer}
          onChange={(e) => setSetting('typingAnswer', e.target.checked)}
          className="h-5 w-5 accent-red-600"
        />
      </label>
    </div>
    </Fold>
  )
}
