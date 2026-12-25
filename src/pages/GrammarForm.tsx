import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Button from '../components/Button'
import { Errors, ExamplesEditor, Field, FormCard, Input, TagsInput, TextArea, inputCls } from '../components/form'
import Modal from '../components/Modal'
import { BackButton, useGoBack } from '../components/PageStack'
import PageHeader from '../components/PageHeader'
import { takeSnapshot } from '../db/backup'
import { db } from '../db/db'
import { deleteGrammar, orderExercise, resetToBuiltin, saveGrammar, splitTags, validateGrammar } from '../db/edit'
import type { Example, Exercise, GrammarPoint } from '../db/types'
import { newId } from '../lib/id'

/** Exercise as typed in the form. */
interface Draft {
  id: string
  type: 'fill' | 'order'
  /** fill: sentence with ___. order: parts separated by spaces. */
  text: string
  answer: string
  wrong: string
  vi: string
}

function toDraft(e: Exercise): Draft {
  return e.type === 'fill'
    ? { id: e.id, type: 'fill', text: e.prompt, answer: String(e.answer), wrong: (e.options ?? []).join(', '), vi: e.vi ?? '' }
    : { id: e.id, type: 'order', text: (e.answer as string[]).join(' ') + (e.prompt.match(/[。？！]$/)?.[0] ?? ''), answer: '', wrong: '', vi: e.vi ?? '' }
}

function fromDraft(d: Draft): Exercise {
  return d.type === 'fill'
    ? { id: d.id, type: 'fill', prompt: d.text, answer: d.answer, options: splitTags(d.wrong), vi: d.vi }
    : orderExercise(d.text, d.vi, d.id)
}

export default function GrammarForm() {
  const { id } = useParams()
  const existing = useLiveQuery(async () => (id ? ((await db.grammar.get(id)) ?? null) : null), [id])
  if (existing === undefined) return null
  if (id && !existing) return <p className="p-4">Không tìm thấy điểm ngữ pháp này.</p>
  return <Form key={existing?.id ?? 'new'} existing={existing ?? undefined} />
}

function Form({ existing }: { existing?: GrammarPoint }) {
  const nav = useNavigate()
  const { back, backPast } = useGoBack()
  const [title, setTitle] = useState(existing?.title ?? '')
  const [hsk, setHsk] = useState(existing?.hsk ? String(existing.hsk) : '')
  const [pattern, setPattern] = useState(existing?.pattern ?? '')
  const [explanation, setExplanation] = useState(existing?.explanation ?? '')
  const [tags, setTags] = useState(existing?.tags.join(', ') ?? '')
  const [examples, setExamples] = useState<Example[]>(existing?.examples ?? [])
  const [drafts, setDrafts] = useState<Draft[]>(existing?.exercises.map(toDraft) ?? [])
  const [errors, setErrors] = useState<string[]>([])
  const [confirm, setConfirm] = useState<'delete' | 'reset' | null>(null)
  const [busy, setBusy] = useState(false)
  const isBuiltin = existing?.source === 'builtin'

  const setDraft = (i: number, patch: Partial<Draft>) => setDrafts(drafts.map((d, j) => (j === i ? { ...d, ...patch } : d)))
  const add = (type: Draft['type']) => setDrafts([...drafts, { id: newId(), type, text: '', answer: '', wrong: '', vi: '' }])

  async function save() {
    const input = {
      title, hsk: Number(hsk) || undefined, pattern, explanation,
      examples, exercises: drafts.map(fromDraft), tags: splitTags(tags),
    }
    const errs = validateGrammar(input)
    setErrors(errs)
    if (errs.length) return
    setBusy(true)
    try {
      const g = await saveGrammar(input, existing)
      // An edit returns to the page it was opened from; a new one shows its page.
      if (existing) back(`/grammar/${g.id}`)
      else nav(`/grammar/${g.id}`, { replace: true })
    } finally { setBusy(false) }
  }

  return (
    <>
      <div className="pt-4">
        <BackButton fallback="/grammar" label="Huỷ" />
      </div>
      <PageHeader eyebrow={existing ? 'Sửa ngữ pháp' : 'Ngữ pháp của bạn'} title={existing ? 'Sửa điểm ngữ pháp' : 'Thêm ngữ pháp'} />
      <div className="space-y-3">
        {isBuiltin && (
          <p className="rounded-3xl bg-white/50 p-4 text-sm font-light ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
            Đây là bài có sẵn. Sau khi sửa, bản cập nhật nội dung sẽ không ghi đè lên thay đổi của bạn. Tiến độ ôn tập vẫn được giữ nguyên.
          </p>
        )}
        <FormCard title="Nội dung">
          <Field label="Tên điểm ngữ pháp">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Câu chữ 把" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cấp HSK">
              <select value={hsk} onChange={(e) => setHsk(e.target.value)} className={inputCls}>
                <option value="">Không</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>HSK {n}</option>)}
              </select>
            </Field>
            <Field label="Cấu trúc">
              <Input className="hanzi" value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="S + 把 + O + V" />
            </Field>
          </div>
          <Field label="Giải thích">
            <TextArea rows={4} value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="Dùng khi…" />
          </Field>
          <TagsInput value={tags} onChange={setTags} table="grammar" />
        </FormCard>

        <FormCard title="Câu ví dụ">
          <ExamplesEditor value={examples} onChange={setExamples} />
        </FormCard>

        <FormCard title="Bài tập">
          <p className="text-xs font-light text-stone-500 dark:text-slate-400">
            Bài tập dùng để ôn điểm này mỗi ngày. Chưa có bài tập thì điểm này không vào lượt ôn.
          </p>
          {drafts.map((d, i) => (
            <div key={d.id} className="space-y-2 rounded-3xl bg-white/50 p-3 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
              <div className="flex items-center justify-between px-1">
                <span className="label">{i + 1}. {d.type === 'fill' ? 'Điền vào chỗ trống' : 'Sắp xếp câu'}</span>
                <button type="button" className="text-xs text-rose-600 dark:text-rose-400" onClick={() => setDrafts(drafts.filter((_, j) => j !== i))}>
                  Xoá
                </button>
              </div>
              {d.type === 'fill' ? (
                <>
                  <Field label="Câu, dùng ___ cho chỗ trống">
                    <Input className="hanzi" value={d.text} onChange={(e) => setDraft(i, { text: e.target.value })} placeholder="我___学生。" />
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Đáp án đúng">
                      <Input className="hanzi" value={d.answer} onChange={(e) => setDraft(i, { answer: e.target.value })} placeholder="是" />
                    </Field>
                    <Field label="Lựa chọn sai">
                      <Input className="hanzi" value={d.wrong} onChange={(e) => setDraft(i, { wrong: e.target.value })} placeholder="在, 很, 有" />
                    </Field>
                  </div>
                </>
              ) : (
                <Field label="Câu đúng, cách nhau bằng dấu cách" hint="Mỗi phần cách nhau sẽ thành một ô để sắp xếp.">
                  <Input className="hanzi" value={d.text} onChange={(e) => setDraft(i, { text: e.target.value })} placeholder="我 是 学生 。" />
                </Field>
              )}
              <Input value={d.vi} onChange={(e) => setDraft(i, { vi: e.target.value })} placeholder="Nghĩa tiếng Việt (gợi ý khi làm bài)" />
            </div>
          ))}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-soft py-3 text-sm" onClick={() => add('fill')}>+ Điền chỗ trống</button>
            <button type="button" className="btn-soft py-3 text-sm" onClick={() => add('order')}>+ Sắp xếp câu</button>
          </div>
        </FormCard>

        <Errors list={errors} />
        <Button variant="primary" disabled={busy} onClick={save}>{existing ? 'Lưu thay đổi' : 'Thêm ngữ pháp'}</Button>
        {existing?.source === 'user' && <Button variant="danger" onClick={() => setConfirm('delete')}>Xoá điểm ngữ pháp này</Button>}
        {isBuiltin && existing?.edited && <Button onClick={() => setConfirm('reset')}>Khôi phục bản gốc</Button>}
      </div>

      {confirm && existing && (
        <Modal title={confirm === 'delete' ? 'Xoá điểm ngữ pháp này?' : 'Khôi phục bản gốc?'} onClose={() => setConfirm(null)}>
          <p className="text-sm font-light">
            {confirm === 'delete'
              ? 'Bài, thẻ ôn tập và lịch sử ôn sẽ bị xoá. Bạn có thể lấy lại từ bản sao lưu tự động trong Cài đặt.'
              : 'Nội dung và bài tập trở về bản gốc. Thẻ và tiến độ ôn tập được giữ lại.'}
          </p>
          <div className="mt-4 space-y-2">
            <Button
              variant={confirm === 'delete' ? 'danger' : 'primary'}
              onClick={async () => {
                if (confirm === 'delete') {
                  await takeSnapshot('Trước khi xoá ngữ pháp ' + existing.title)
                  await deleteGrammar(existing.id)
                  backPast(`/grammar/${existing.id}`, '/grammar')
                } else {
                  await resetToBuiltin('grammar', existing.id)
                  back(`/grammar/${existing.id}`)
                }
              }}
            >
              {confirm === 'delete' ? 'Xoá' : 'Khôi phục'}
            </Button>
            <Button onClick={() => setConfirm(null)}>Huỷ</Button>
          </div>
        </Modal>
      )}
    </>
  )
}
