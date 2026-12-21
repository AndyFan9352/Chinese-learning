import { useEffect, useState } from 'react'
import Fold from './Fold'

export function isStandalone() {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function Row({ ok, label, note }: { ok: boolean | null; label: string; note: string }) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
          ok ? 'bg-green-200 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-white/70 text-stone-500 ring-1 ring-white dark:bg-white/10 dark:ring-white/10'
        }`}
      >
        {ok ? '✓' : '·'}
      </span>
      <span>
        <span className="block text-sm">{label}</span>
        <span className="block text-xs font-light text-stone-500 dark:text-slate-400">{note}</span>
      </span>
    </li>
  )
}

/** Install steps for iPhone plus live checks: home screen, offline, storage. */
export default function AppStatus() {
  const standalone = isStandalone()
  const [offline, setOffline] = useState<boolean | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null))
    if (!('serviceWorker' in navigator)) { setOffline(false); return }
    navigator.serviceWorker.ready.then(() => setOffline(true)).catch(() => setOffline(false))
  }, [])
  return (
    <Fold
      icon="📱"
      title="Ứng dụng trên iPhone"
      summary={[standalone ? 'Đã cài' : 'Chưa cài lên Màn hình chính', offline ? 'dùng offline được' : null].filter(Boolean).join(' · ')}
    >
      <ul className=" divide-y divide-white/70 dark:divide-white/10">
        <Row ok={standalone} label={standalone ? 'Đã cài lên Màn hình chính' : 'Chưa cài lên Màn hình chính'} note="Mở từ biểu tượng trên Màn hình chính để Safari không xoá dữ liệu sau 7 ngày." />
        <Row ok={offline} label={offline ? 'Dùng được khi không có mạng' : 'Đang chuẩn bị dùng offline…'} note="Toàn bộ từ vựng, ngữ pháp và thứ tự nét được lưu sẵn trong máy." />
        <Row ok={persisted} label={persisted ? 'Dữ liệu được giữ lâu dài' : 'Dữ liệu có thể bị xoá khi máy đầy bộ nhớ'} note="Vẫn nên sao lưu mỗi tuần (Sao lưu ở trên) và lưu tệp vào iCloud Drive." />
      </ul>
      {!standalone && (
        <ol className="mt-3 space-y-2 rounded-3xl bg-white/50 p-4 text-sm ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
          <li><span className="label mr-1">1</span> Mở trang này bằng <b>Safari</b>.</li>
          <li><span className="label mr-1">2</span> Nhấn nút <b>Chia sẻ</b> (ô vuông có mũi tên lên) ở thanh dưới.</li>
          <li><span className="label mr-1">3</span> Kéo xuống, chọn <b>Thêm vào MH chính</b>, rồi nhấn <b>Thêm</b>.</li>
          <li><span className="label mr-1">4</span> Từ nay mở ứng dụng bằng biểu tượng <b>Học tiếng Trung</b>.</li>
        </ol>
      )}
    </Fold>
  )
}
