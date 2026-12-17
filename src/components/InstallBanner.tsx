import { useState } from 'react'

// iOS Safari can wipe site data after ~7 days without a visit unless the app
// is added to the Home Screen, so nudge the user until it runs standalone.
function isStandalone() {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export default function InstallBanner() {
  const [hidden, setHidden] = useState(
    () => isStandalone() || sessionStorage.getItem('hideInstall') === '1',
  )
  if (hidden) return null
  return (
    <div className="mt-3 rounded-3xl bg-amber-50/80 p-3 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
      <p className="font-semibold">Hãy thêm ứng dụng vào Màn hình chính</p>
      <p className="mt-1">
        Trên iPhone: nhấn nút <b>Chia sẻ</b> (ô vuông có mũi tên) trong Safari, rồi chọn{' '}
        <b>“Thêm vào MH chính”</b>. Nếu không, Safari có thể xoá dữ liệu học của bạn sau 7 ngày
        không mở.
      </p>
      <button
        className="mt-2 text-xs underline"
        onClick={() => {
          sessionStorage.setItem('hideInstall', '1')
          setHidden(true)
        }}
      >
        Để sau
      </button>
    </div>
  )
}
