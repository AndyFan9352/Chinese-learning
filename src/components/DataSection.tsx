import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import {
  BackupError, exportBackup, importBackup, parseBackup, restoreSnapshot, summarize, type ImportMode,
} from '../db/backup'
import { commitCsv, CSV_TEMPLATE, previewCsv, type CsvPreview } from '../db/csvImport'
import { db } from '../db/db'
import { useSettings } from '../db/settings'
import type { BackupFile } from '../db/types'
import Button from './Button'
import Fold from './Fold'
import Modal from './Modal'

function fmt(ts?: number) {
  if (!ts) return 'chưa có'
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function DataSection() {
  const settings = useSettings()
  const counts = useLiveQuery(async () => ({
    words: await db.words.count(),
    grammar: await db.grammar.count(),
    cards: await db.cards.count(),
    reviews: await db.reviewLogs.count(),
  }), [])
  const snapshots = useLiveQuery(() => db.snapshots.orderBy('createdAt').reverse().toArray(), [])
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [csv, setCsv] = useState<CsvPreview | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [showSnaps, setShowSnaps] = useState(false)
  const [busy, setBusy] = useState(false)
  const jsonInput = useRef<HTMLInputElement>(null)
  const csvInput = useRef<HTMLInputElement>(null)

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setMsg(null)
    try { await fn() } catch (e) {
      setMsg({ ok: false, text: e instanceof BackupError ? e.message : `Lỗi: ${(e as Error).message}` })
    } finally { setBusy(false) }
  }

  async function onJsonFile(f?: File) {
    if (!f) return
    await run(async () => setPending(parseBackup(await f.text())))
  }

  async function onCsvFile(f?: File) {
    if (!f) return
    await run(async () => setCsv(await previewCsv(await f.text())))
  }

  async function doImport(mode: ImportMode) {
    if (!pending) return
    await run(async () => {
      await importBackup(pending, mode)
      setPending(null)
      setConfirmReplace(false)
      setMsg({ ok: true, text: mode === 'merge' ? 'Đã gộp dữ liệu. Bản sao lưu tự động đã được lưu trước đó.' : 'Đã thay thế dữ liệu. Bản sao lưu tự động đã được lưu trước đó.' })
    })
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob(['\uFEFF' + CSV_TEMPLATE], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'mau-tu-vung.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const s = pending ? summarize(pending.tables) : null

  return (
    <Fold icon="💾" title="Dữ liệu &amp; sao lưu" summary={`Sao lưu gần nhất: ${fmt(settings.lastBackupAt)}`}>
      <p className="text-sm text-stone-500 dark:text-slate-400">
        {counts ? `${counts.words} từ · ${counts.grammar} ngữ pháp · ${counts.cards} thẻ ôn · ${counts.reviews} lượt ôn` : '…'}
      </p>
      <p className="text-sm text-stone-500 dark:text-slate-400">Sao lưu gần nhất: {fmt(settings.lastBackupAt)}</p>

      <div className="mt-3 space-y-2">
        <Button variant="primary" disabled={busy} onClick={() => run(async () => {
          const r = await exportBackup()
          if (r !== 'cancelled') setMsg({ ok: true, text: 'Đã tạo tệp sao lưu.' })
        })}>
          Sao lưu (xuất JSON)
        </Button>
        <Button disabled={busy} onClick={() => jsonInput.current?.click()}>Khôi phục từ tệp JSON</Button>
        <Button disabled={busy} onClick={() => csvInput.current?.click()}>Nhập từ vựng (CSV)</Button>
        <div className="flex justify-between px-1 text-sm">
          <button className="text-red-600 underline dark:text-red-400" onClick={downloadTemplate}>Tải tệp CSV mẫu</button>
          <button className="text-red-600 underline dark:text-red-400" onClick={() => setShowSnaps(true)}>
            Bản sao lưu tự động ({snapshots?.length ?? 0})
          </button>
        </div>
      </div>

      {msg && (
        <p className={`mt-3 rounded-lg p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-300' : 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-300'}`}>
          {msg.text}
        </p>
      )}

      <input ref={jsonInput} type="file" accept="application/json,.json" hidden onChange={(e) => { onJsonFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={csvInput} type="file" accept=".csv,text/csv" hidden onChange={(e) => { onCsvFile(e.target.files?.[0]); e.target.value = '' }} />

      {pending && s && (
        <Modal title="Khôi phục dữ liệu" onClose={() => { setPending(null); setConfirmReplace(false) }}>
          <p className="text-sm">
            Tệp sao lưu ngày <b>{fmt(pending.exportedAt)}</b>: {s.words} từ, {s.grammar} ngữ pháp, {s.cards} thẻ ôn, {s.reviews} lượt ôn.
          </p>
          <p className="mt-2 text-sm text-stone-500 dark:text-slate-400">Dữ liệu hiện tại sẽ được tự động sao lưu trước khi nhập.</p>
          {!confirmReplace ? (
            <div className="mt-4 space-y-2">
              <Button variant="primary" disabled={busy} onClick={() => doImport('merge')}>Gộp với dữ liệu hiện tại</Button>
              <p className="px-1 text-xs text-stone-500 dark:text-slate-400">Giữ cả hai; với cùng một mục, giữ bản sửa/ôn gần nhất.</p>
              <Button variant="danger" disabled={busy} onClick={() => setConfirmReplace(true)}>Thay thế toàn bộ</Button>
              <Button disabled={busy} onClick={() => setPending(null)}>Huỷ</Button>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              <p className="rounded-lg bg-red-50 p-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-300">
                Toàn bộ dữ liệu hiện tại sẽ bị thay bằng nội dung tệp này. Bạn vẫn có thể khôi phục lại từ "Bản sao lưu tự động".
              </p>
              <Button variant="danger" disabled={busy} onClick={() => doImport('replace')}>Xác nhận thay thế</Button>
              <Button disabled={busy} onClick={() => setConfirmReplace(false)}>Quay lại</Button>
            </div>
          )}
        </Modal>
      )}

      {csv && (
        <Modal title="Nhập từ vựng CSV" onClose={() => setCsv(null)}>
          <p className="text-sm">
            <b>{csv.words.length}</b> từ mới sẽ được thêm.
            {csv.duplicates.length > 0 && <> Bỏ qua {csv.duplicates.length} từ đã có ({csv.duplicates.slice(0, 5).join('、')}{csv.duplicates.length > 5 ? '…' : ''}).</>}
          </p>
          {csv.errors.length > 0 && (
            <ul className="mt-2 max-h-32 list-disc overflow-y-auto pl-5 text-sm text-red-700 dark:text-red-300">
              {csv.errors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
          {csv.words.length > 0 && (
            <ul className="mt-2 max-h-40 overflow-y-auto rounded-2xl bg-white/60 p-2.5 text-sm dark:bg-white/5">
              {csv.words.slice(0, 50).map((w) => (
                <li key={w.id}><span className="hanzi">{w.hanzi}</span> · {w.pinyin} · {w.meaningVi}</li>
              ))}
            </ul>
          )}
          <div className="mt-4 space-y-2">
            <Button variant="primary" disabled={busy || csv.words.length === 0} onClick={() => run(async () => {
              await commitCsv(csv.words)
              setMsg({ ok: true, text: `Đã thêm ${csv.words.length} từ.` })
              setCsv(null)
            })}>
              Thêm {csv.words.length} từ
            </Button>
            <Button onClick={() => setCsv(null)}>Huỷ</Button>
          </div>
        </Modal>
      )}

      {showSnaps && (
        <Modal title="Bản sao lưu tự động" onClose={() => setShowSnaps(false)}>
          <p className="text-sm text-stone-500 dark:text-slate-400">Được tạo tự động trước mỗi lần nhập/khôi phục (giữ 5 bản gần nhất).</p>
          {snapshots?.length ? (
            <ul className="mt-3 space-y-2">
              {snapshots.map((sn) => {
                const c = summarize(sn.data.tables)
                return (
                  <li key={sn.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white/60 p-2.5 text-sm dark:bg-white/5">
                    <span>
                      <b>{fmt(sn.createdAt)}</b><br />
                      {sn.reason} · {c.words} từ, {c.cards} thẻ
                    </span>
                    <button
                      className="shrink-0 rounded-full bg-white/80 px-3.5 py-1.5 font-medium ring-1 ring-white dark:bg-slate-900 dark:ring-slate-700"
                      disabled={busy}
                      onClick={() => run(async () => {
                        await restoreSnapshot(sn.id!)
                        setShowSnaps(false)
                        setMsg({ ok: true, text: 'Đã khôi phục bản sao lưu tự động.' })
                      })}
                    >
                      Khôi phục
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : <p className="mt-3 text-sm">Chưa có bản nào.</p>}
          <div className="mt-4"><Button onClick={() => setShowSnaps(false)}>Đóng</Button></div>
        </Modal>
      )}
    </Fold>
  )
}
