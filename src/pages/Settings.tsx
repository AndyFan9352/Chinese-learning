import { useState } from 'react'
import PageHeader from '../components/PageHeader'
import ComingSoon from '../components/ComingSoon'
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
      <div className="card p-4">
        <p className="mb-2 font-semibold">Giao diện</p>
        <div className="flex rounded-xl bg-stone-100 p-1 dark:bg-slate-800">
          {options.map((o) => (
            <button
              key={o.v}
              onClick={() => { applyTheme(o.v); setTheme(o.v) }}
              className={`flex-1 rounded-lg py-2 text-sm ${theme === o.v ? 'bg-white font-semibold shadow dark:bg-slate-700' : 'text-stone-500 dark:text-slate-400'}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3">
        <ComingSoon phase={1} items={['Sao lưu / khôi phục JSON (gộp hoặc thay thế, tự sao lưu trước)', 'Nhập CSV', 'Nhắc sao lưu hằng tuần', 'Số từ mới / lượt ôn mỗi ngày, mục tiêu ngày']} />
      </div>
      <p className="mt-6 text-center text-xs text-stone-400">Phiên bản 0.1 · Giai đoạn 0</p>
    </>
  )
}
