import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { exportBackup } from '../db/backup'
import { db } from '../db/db'
import { setSetting, useSettings } from '../db/settings'

const DAY = 86_400_000

function daysSince(ts?: number) {
  return ts ? Math.floor((Date.now() - ts) / DAY) : Infinity
}

export default function BackupReminder() {
  const s = useSettings()
  const hasData = useLiveQuery(async () => (await db.cards.count()) + (await db.words.where('source').equals('user').count()) > 0, [], false)
  const [busy, setBusy] = useState(false)
  const since = daysSince(s.lastBackupAt)
  const snoozed = daysSince(s.backupReminderSnoozedAt) < 1
  if (!hasData || since < s.backupReminderDays || snoozed) return null
  return (
    <div className="card mb-3 border-l-4 border-l-sky-500 p-4">
      <p className="font-semibold">💾 Đã đến lúc sao lưu</p>
      <p className="mt-1 text-sm text-stone-600 dark:text-slate-300">
        {since === Infinity ? 'Bạn chưa sao lưu lần nào.' : `Lần sao lưu gần nhất: ${since} ngày trước.`} Lưu một tệp vào
        ứng dụng Tệp hoặc iCloud Drive để không mất tiến độ.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          disabled={busy}
          className="flex-1 rounded-xl bg-sky-600 py-2.5 font-semibold text-white active:bg-sky-700 disabled:opacity-50"
          onClick={async () => {
            setBusy(true)
            try { await exportBackup() } finally { setBusy(false) }
          }}
        >
          Sao lưu ngay
        </button>
        <button className="rounded-xl px-4 py-2.5 text-sm text-stone-500 dark:text-slate-400" onClick={() => setSetting('backupReminderSnoozedAt', Date.now())}>
          Nhắc lại mai
        </button>
      </div>
    </div>
  )
}
