import { useEffect, useState } from 'react'
import PageHeader from '../components/PageHeader'
import DataSection from '../components/DataSection'
import StudySettings from '../components/StudySettings'
import Credits from '../components/Credits'
import { applyTheme, getTheme, type Theme } from '../theme'

const options: { v: Theme; label: string }[] = [
  { v: 'system', label: 'Theo máy' },
  { v: 'light', label: 'Sáng' },
  { v: 'dark', label: 'Tối' },
]

export default function Settings() {
  const [theme, setTheme] = useState<Theme>(getTheme)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null))
  }, [])
  return (
    <>
      <PageHeader title="Cài đặt" />
      <div className="space-y-3">
        <DataSection />
        <StudySettings />
        <div className="card p-4">
          <p className="mb-2 font-medium">Giao diện</p>
          <div className="flex rounded-full bg-white/50 p-1 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
            {options.map((o) => (
              <button
                key={o.v}
                onClick={() => { applyTheme(o.v); setTheme(o.v) }}
                className={`flex-1 rounded-full py-2.5 text-sm ${theme === o.v ? 'bg-stone-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-500 dark:text-slate-400'}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <Credits />
      </div>
      <p className="mt-6 text-center text-xs text-stone-400">
        Phiên bản 0.7 · Giai đoạn 6
        {persisted !== null && <> · Lưu trữ {persisted ? 'bền vững ✓' : 'tạm thời'}</>}
      </p>
    </>
  )
}
