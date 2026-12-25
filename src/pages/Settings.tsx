import { useState } from 'react'
import AppStatus from '../components/AppStatus'
import PageHeader from '../components/PageHeader'
import DataSection from '../components/DataSection'
import SyncSection from '../components/SyncSection'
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
  return (
    <>
      <PageHeader title="Cài đặt" />
      <div className="space-y-2.5">
        <SyncSection />
        <DataSection />
        <StudySettings />
        <div className="card flex items-center gap-3 px-4 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/70 text-base ring-1 ring-white dark:bg-white/10 dark:ring-white/10">🌓</span>
          <span className="flex-1 font-medium">Giao diện</span>
          <div className="flex rounded-full bg-white/50 p-0.5 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
            {options.map((o) => (
              <button
                key={o.v}
                onClick={() => { applyTheme(o.v); setTheme(o.v) }}
                className={`rounded-full px-3 py-1.5 text-xs ${theme === o.v ? 'bg-stone-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-500 dark:text-slate-400'}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <AppStatus />
        <Credits />
      </div>
      <p className="mt-6 text-center text-xs text-stone-400">
        Học tiếng Trung · phiên bản 7.2 · miễn phí, dữ liệu nằm trên máy bạn
      </p>
    </>
  )
}
