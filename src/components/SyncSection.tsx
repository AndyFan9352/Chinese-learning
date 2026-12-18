import { useEffect, useState } from 'react'
import { connectSync, disconnectSync, getSyncConfig, onSyncChange, syncNow, type SyncConfig } from '../db/sync'
import Button from './Button'
import { Input } from './form'
import Modal from './Modal'

const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=H%E1%BB%8Dc%20ti%E1%BA%BFng%20Trung%20sync'

function useSyncConfig(): SyncConfig | null {
  const [cfg, setCfg] = useState(getSyncConfig)
  useEffect(() => onSyncChange(() => setCfg(getSyncConfig())), [])
  return cfg
}

function when(ms?: number) {
  if (!ms) return 'chưa đồng bộ'
  const d = new Date(ms)
  const today = new Date().toDateString() === d.toDateString()
  const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  return today ? `hôm nay lúc ${time}` : `${d.toLocaleDateString('vi-VN')} ${time}`
}

export default function SyncSection() {
  const cfg = useSyncConfig()
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmOff, setConfirmOff] = useState(false)

  async function run(fn: () => Promise<string>) {
    setBusy(true); setMsg(null)
    try { setMsg({ ok: true, text: await fn() }) } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) }) } finally { setBusy(false) }
  }

  if (!cfg) {
    return (
      <div className="card card-lilac space-y-3 p-4">
        <div>
          <p className="font-medium">Đồng bộ giữa các thiết bị</p>
          <p className="mt-1 text-sm font-light text-stone-600 dark:text-slate-300">
            Lưu tiến độ, lịch sử ôn, từ bạn thêm và thẻ vào một gist bí mật trên tài khoản GitHub của bạn. Miễn phí, chỉ bạn xem được.
          </p>
        </div>
        <ol className="space-y-1.5 text-sm font-light">
          <li>1. <a href={TOKEN_URL} target="_blank" rel="noreferrer" className="font-normal underline">Mở trang tạo token trên GitHub</a> (ô “gist” đã được chọn sẵn).</li>
          <li>2. Chọn thời hạn <b>No expiration</b>, rồi bấm <b>Generate token</b>.</li>
          <li>3. Sao chép token (bắt đầu bằng ghp_) và dán vào đây.</li>
          <li>4. Làm như vậy trên mỗi thiết bị (dùng lại cùng token cũng được).</li>
        </ol>
        <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="ghp_…" autoCapitalize="none" spellCheck={false} aria-label="GitHub token" />
        <Button variant="primary" disabled={busy || !token.trim()} onClick={() => run(async () => {
          const login = await connectSync(token)
          setToken('')
          return `Đã kết nối với GitHub (${login}) và đồng bộ xong.`
        })}>
          {busy ? 'Đang kết nối…' : 'Kết nối và đồng bộ'}
        </Button>
        {msg && <p className={`text-sm ${msg.ok ? 'text-green-700 dark:text-green-400' : 'text-rose-600 dark:text-rose-400'}`}>{msg.text}</p>}
      </div>
    )
  }

  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium">Đồng bộ giữa các thiết bị</p>
          <p className="mt-0.5 text-sm font-light text-stone-600 dark:text-slate-300">GitHub: {cfg.login ?? '—'} · {when(cfg.lastSyncAt)}</p>
        </div>
        <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${cfg.lastError ? 'bg-rose-500' : 'bg-green-500'}`} />
      </div>
      {cfg.lastError && !msg && <p className="text-sm text-rose-600 dark:text-rose-400">{cfg.lastError}</p>}
      <p className="text-xs font-light text-stone-500 dark:text-slate-400">
        Tự động đồng bộ khi mở ứng dụng và vài giây sau khi bạn ôn hoặc sửa từ. Cài đặt (giới hạn mỗi ngày, giao diện) vẫn riêng cho từng máy.
      </p>
      <Button variant="primary" disabled={busy} onClick={() => run(async () => {
        const n = await syncNow()
        return n ? `Đã đồng bộ, nhận ${n} thay đổi từ thiết bị khác.` : 'Đã đồng bộ. Không có thay đổi mới.'
      })}>
        {busy ? 'Đang đồng bộ…' : 'Đồng bộ ngay'}
      </Button>
      <button className="w-full text-center text-sm text-stone-500 underline dark:text-slate-400" onClick={() => setConfirmOff(true)}>Ngắt kết nối trên máy này</button>
      {msg && <p className={`text-sm ${msg.ok ? 'text-green-700 dark:text-green-400' : 'text-rose-600 dark:text-rose-400'}`}>{msg.text}</p>}
      {confirmOff && (
        <Modal title="Ngắt đồng bộ trên máy này?" onClose={() => setConfirmOff(false)}>
          <p className="text-sm font-light">Máy này sẽ quên token và ngừng đồng bộ. Dữ liệu trên máy này và trên GitHub vẫn giữ nguyên.</p>
          <div className="mt-4 space-y-2">
            <Button variant="danger" onClick={() => { disconnectSync(); setConfirmOff(false); setMsg(null) }}>Ngắt kết nối</Button>
            <Button onClick={() => setConfirmOff(false)}>Huỷ</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
