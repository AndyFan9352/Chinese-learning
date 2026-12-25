import { useState } from 'react'
import { Link } from 'react-router-dom'
import { isStandalone } from './AppStatus'

// iOS Safari can wipe site data after ~7 days without a visit unless the app
// is added to the Home Screen, so nudge the user until it runs standalone.
export default function InstallBanner() {
  const [hidden, setHidden] = useState(
    () => isStandalone() || sessionStorage.getItem('hideInstall') === '1',
  )
  // Also hidden once closed on another screen.
  if (hidden || sessionStorage.getItem('hideInstall') === '1') return null
  const hide = () => {
    sessionStorage.setItem('hideInstall', '1')
    setHidden(true)
  }
  return (
    <div className="card card-blush mt-4 p-4 text-sm">
      <p className="text-base font-normal">Thêm ứng dụng vào Màn hình chính</p>
      <p className="mt-1 font-light">
        Trong Safari, nhấn <b>Chia sẻ</b> rồi chọn <b>Thêm vào MH chính</b>. Nếu không, Safari có thể xoá dữ liệu học sau 7 ngày không mở.
      </p>
      <div className="mt-3 flex items-center gap-3">
        <Link to="/settings" className="btn-dark px-4 py-2 text-sm" onClick={hide}>Xem hướng dẫn</Link>
        <button className="text-sm text-stone-600 dark:text-slate-300" onClick={hide}>Để sau</button>
      </div>
    </div>
  )
}
