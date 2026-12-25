import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Button from '../components/Button'
import { Errors, Field, FormCard, Input, TextArea, inputCls } from '../components/form'
import { BackButton, useGoBack } from '../components/PageStack'
import PageHeader from '../components/PageHeader'
import { db } from '../db/db'
import { parseLines, saveReading, validateReading } from '../db/readings'
import type { Reading, ReadingQuestion } from '../db/types'
import { autoPinyin } from '../lib/autoPinyin'

interface Draft { type: 'mc' | 'tf'; zh: string; vi: string; options: string[]; answer: number | boolean }

const toDraft = (q: ReadingQuestion): Draft => ({ type: q.type, zh: q.zh, vi: q.vi ?? '', options: q.options ?? ['', '', ''], answer: q.answer })
const fromDraft = (d: Draft): ReadingQuestion =>
  d.type === 'tf' ? { type: 'tf', zh: d.zh.trim(), vi: d.vi.trim() || undefined, answer: d.answer === true }
    : { type: 'mc', zh: d.zh.trim(), vi: d.vi.trim() || undefined, options: d.options, answer: Number(d.answer) || 0 }

export default function ReadingForm() {
  const { id } = useParams()
  const existing = useLiveQuery(async () => (id ? ((await db.readings.get(id)) ?? null) : null), [id])
  if (existing === undefined) return null
  if (id && !existing) return <p className="p-4">Không tìm thấy bài đọc này.</p>
  return <Form key={existing?.id ?? 'new'} existing={existing ?? undefined} />
}

function Form({ existing }: { existing?: Reading }) {
  const nav = useNavigate()
  const { back } = useGoBack()
  const [title, setTitle] = useState(existing?.title ?? '')
  const [topic, setTopic] = useState(existing?.topic ?? '')
  const [hsk, setHsk] = useState(existing?.hsk ? String(existing.hsk) : '')
  const [zh, setZh] = useState(existing?.lines.map((l) => (l.speaker ? `${l.speaker}：${l.zh}` : l.zh)).join('\n') ?? '')
  const [vi, setVi] = useState(existing?.lines.map((l) => l.vi ?? '').join('\n') ?? '')
  const [drafts, setDrafts] = useState<Draft[]>(existing?.questions.map(toDraft) ?? [])
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const lineCount = zh.split('\n').filter((l) => l.trim()).length
  const viCount = vi.split('\n').filter((l) => l.trim()).length

  const setDraft = (i: number, patch: Partial<Draft>) => setDrafts(drafts.map((d, j) => (j === i ? { ...d, ...patch } : d)))

  async function save() {
    const lines = parseLines(zh, vi)
    const input = { title, topic, hsk: Number(hsk) || undefined, lines, questions: drafts.map(fromDraft), tags: existing?.tags ?? [] }
    const errs = validateReading(input)
    setErrors(errs)
    if (errs.length) return
    setBusy(true)
    try {
      // Keep pinyin of lines that did not change; make it for the rest.
      const old = new Map(existing?.lines.map((l) => [l.zh, l]) ?? [])
      const need = lines.filter((l) => !old.get(l.zh)?.pinyin)
      const made = await autoPinyin([...need.map((l) => l.zh), ...lines.filter((l) => l.speaker).map((l) => l.speaker!)])
      const fresh = new Map(need.map((l, i) => [l.zh, made[i]]))
      const speakers = made.slice(need.length)
      let s = 0
      input.lines = lines.map((l) => ({
        ...l,
        pinyin: old.get(l.zh)?.pinyin ?? fresh.get(l.zh),
        ...(l.speaker ? { speakerPinyin: speakers[s++] } : {}),
      }))
      const r = await saveReading(input, existing)
      if (existing) back(`/reading/${r.id}`)
      else nav(`/reading/${r.id}`, { replace: true })
    } finally { setBusy(false) }
  }

  return (
    <>
      <div className="pt-4">
        <BackButton fallback="/reading" label="Huỷ" />
      </div>
      <PageHeader eyebrow="Bài đọc của bạn" title={existing ? 'Sửa bài đọc' : 'Thêm bài đọc'} sub="Bài bạn thêm chỉ lưu trên thiết bị của bạn (và bản đồng bộ riêng nếu bật)." />
      <div className="space-y-3">
        <FormCard title="Thông tin">
          <Field label="Tiêu đề">
            <Input className="hanzi" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="我的家" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Chủ đề (tiếng Việt)">
              <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Gia đình" />
            </Field>
            <Field label="Cấp HSK">
              <select value={hsk} onChange={(e) => setHsk(e.target.value)} className={inputCls}>
                <option value="">Không</option>
                {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>HSK {n}</option>)}
              </select>
            </Field>
          </div>
        </FormCard>

        <FormCard title="Nội dung">
          <Field label={`Tiếng Trung · ${lineCount} dòng`} hint="Mỗi câu một dòng. Hội thoại: viết tên người nói trước dấu hai chấm, ví dụ 小明：你好！ Pinyin được tạo tự động khi lưu.">
            <TextArea rows={8} className="hanzi" value={zh} onChange={(e) => setZh(e.target.value)} placeholder={'小明：你好！\n小红：你好！你去哪儿？'} />
          </Field>
          <Field label={`Tiếng Việt (không bắt buộc) · ${viCount} dòng`} hint={viCount && viCount !== lineCount ? '⚠ Số dòng chưa khớp với tiếng Trung. Dòng thứ n là bản dịch của câu thứ n.' : 'Dòng thứ n là bản dịch của câu thứ n.'}>
            <TextArea rows={6} value={vi} onChange={(e) => setVi(e.target.value)} placeholder={'Chào bạn!\nChào bạn! Bạn đi đâu thế?'} />
          </Field>
        </FormCard>

        <FormCard title="Câu hỏi (không bắt buộc)">
          {drafts.map((d, i) => (
            <div key={i} className="space-y-2 rounded-3xl bg-white/50 p-3 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
              <div className="flex items-center justify-between px-1">
                <span className="label">{i + 1}. {d.type === 'mc' ? 'Trắc nghiệm' : 'Đúng / sai'}</span>
                <button type="button" className="text-xs text-rose-600 dark:text-rose-400" onClick={() => setDrafts(drafts.filter((_, j) => j !== i))}>Xoá</button>
              </div>
              <Input className="hanzi" value={d.zh} onChange={(e) => setDraft(i, { zh: e.target.value })} placeholder={d.type === 'mc' ? '小明去哪儿？' : '小明是老师。'} />
              <Input value={d.vi} onChange={(e) => setDraft(i, { vi: e.target.value })} placeholder="Nghĩa tiếng Việt (không bắt buộc)" />
              {d.type === 'mc' ? (
                d.options.map((o, k) => (
                  <div key={k} className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Đáp án đúng"
                      onClick={() => setDraft(i, { answer: k })}
                      className={`h-7 w-7 shrink-0 rounded-full ring-1 ${d.answer === k ? 'bg-green-600 text-white ring-green-600' : 'ring-stone-300 dark:ring-slate-600'}`}
                    >
                      {d.answer === k ? '✓' : ''}
                    </button>
                    <Input className="hanzi" value={o} onChange={(e) => setDraft(i, { options: d.options.map((x, j) => (j === k ? e.target.value : x)) })} placeholder={`Lựa chọn ${k + 1}`} />
                  </div>
                ))
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {[true, false].map((v) => (
                    <button key={String(v)} type="button" onClick={() => setDraft(i, { answer: v })} className={`chip py-2.5 ${d.answer === v ? 'chip-on' : ''}`}>
                      {v ? 'Câu này đúng' : 'Câu này sai'}
                    </button>
                  ))}
                </div>
              )}
              {d.type === 'mc' && <p className="px-1 text-xs font-light text-stone-500 dark:text-slate-400">Chạm vòng tròn để chọn đáp án đúng.</p>}
            </div>
          ))}
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => setDrafts([...drafts, { type: 'mc', zh: '', vi: '', options: ['', '', ''], answer: 0 }])}>+ Trắc nghiệm</Button>
            <Button onClick={() => setDrafts([...drafts, { type: 'tf', zh: '', vi: '', options: [], answer: true }])}>+ Đúng / sai</Button>
          </div>
        </FormCard>

        <Errors list={errors} />
        <Button variant="primary" disabled={busy} onClick={save}>{busy ? 'Đang lưu…' : 'Lưu bài đọc'}</Button>
      </div>
    </>
  )
}
