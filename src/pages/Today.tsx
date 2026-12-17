import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import BackupReminder from '../components/BackupReminder'
import { ToneHanzi, TonePinyin } from '../components/Pinyin'
import { useSettings } from '../db/settings'

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="card flex-1 p-3 text-center">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-stone-500 dark:text-slate-400">{label}</div>
    </div>
  )
}

export default function Today() {
  const settings = useSettings()
  const done = 0
  const goal = settings.dailyGoal
  return (
    <>
      <PageHeader title="Hôm nay" sub={`Ngày học bắt đầu lúc ${settings.dayStartHour}:00 sáng`} />
      <BackupReminder />

      <div className="flex gap-3">
        <Stat value="🔥 0" label="Chuỗi ngày" />
        <Stat value="0" label="Đến hạn ôn" />
        <Stat value={String(settings.newPerDay)} label="Từ mới" />
      </div>

      <div className="card mt-3 p-4">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Mục tiêu hôm nay</span>
          <span className="text-sm text-stone-500 dark:text-slate-400">{done}/{goal} thẻ</span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
          <div className="h-full rounded-full bg-red-600" style={{ width: `${(done / goal) * 100}%` }} />
        </div>
        <Link
          to="/review"
          className="mt-4 block rounded-xl bg-red-600 py-3 text-center font-semibold text-white active:bg-red-700"
        >
          Bắt đầu ôn tập
        </Link>
      </div>

      <h2 className="mt-6 mb-2 font-semibold">Xem trước kiểu hiển thị</h2>
      <div className="card p-4">
        <div className="flex items-start justify-between">
          <ToneHanzi hanzi="汉语" pinyin="hàn yǔ" className="text-5xl" />
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">HSK 1</span>
        </div>
        <TonePinyin pinyin="hàn yǔ" className="mt-2 block text-lg" />
        <p className="mt-1">tiếng Hán, tiếng Trung</p>
        <p className="mt-1 text-sm text-amber-500">★★★★☆ <span className="text-stone-500 dark:text-slate-400">phổ biến</span></p>
        <p className="mt-3 text-xs text-stone-500 dark:text-slate-400">
          Màu thanh điệu: <span className="text-red-600 dark:text-red-400">1</span> ·{' '}
          <span className="text-orange-500 dark:text-orange-300">2</span> ·{' '}
          <span className="text-green-600 dark:text-green-400">3</span> ·{' '}
          <span className="text-blue-600 dark:text-blue-400">4</span> ·{' '}
          <span className="text-stone-400">nhẹ</span>
        </p>
      </div>
    </>
  )
}
