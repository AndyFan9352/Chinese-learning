import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Errors, ExamplesEditor, Field, FormCard, Input, MeaningsEditor, PosPicker, StarsPicker, TagsInput, TextArea, inputCls } from '../components/form'
import Modal from '../components/Modal'
import Button from '../components/Button'
import { TonePinyin } from '../components/Pinyin'
import { BackButton, useGoBack } from '../components/PageStack'
import PageHeader from '../components/PageHeader'
import { takeSnapshot } from '../db/backup'
import { db } from '../db/db'
import { deleteWord, findDuplicateWord, resetToBuiltin, saveWord, splitTags, validateWord } from '../db/edit'
import type { Example, Word } from '../db/types'
import { numberedToMarked } from '../lib/pinyin'
import { posAbbrs, wordMeanings } from '../lib/pos'

export default function WordForm() {
  const { id } = useParams()
  const existing = useLiveQuery(async () => (id ? ((await db.words.get(id)) ?? null) : null), [id])
  if (existing === undefined) return null
  if (id && !existing) return <p className="p-4">Không tìm thấy từ này.</p>
  return <Form key={existing?.id ?? 'new'} existing={existing ?? undefined} />
}

function Form({ existing }: { existing?: Word }) {
  const nav = useNavigate()
  const { back, backPast } = useGoBack()
  const [hanzi, setHanzi] = useState(existing?.hanzi ?? '')
  const [pinyin, setPinyin] = useState(existing?.pinyin ?? '')
  const [meanings, setMeanings] = useState<string[]>(existing ? wordMeanings(existing) : [''])
  const [freq, setFreq] = useState<number | undefined>(existing?.freq)
  const [pos, setPos] = useState<string[]>(posAbbrs(existing?.pos))
  const [meaningEn, setMeaningEn] = useState(existing?.meaningEn ?? '')
  const [hsk, setHsk] = useState(existing?.hsk ? String(existing.hsk) : '')
  const [classifiers, setClassifiers] = useState(existing?.classifiers?.join(', ') ?? '')
  const [tags, setTags] = useState(existing?.tags.join(', ') ?? '')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [examples, setExamples] = useState<Example[]>(existing?.examples ?? [])
  const [errors, setErrors] = useState<string[]>([])
  const [dup, setDup] = useState<Word | null>(null)
  const [confirm, setConfirm] = useState<'delete' | 'reset' | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    const input = {
      hanzi, pinyin, meanings, meaningEn, hsk: Number(hsk) || undefined, freq, pos,
      tags: splitTags(tags), examples, notes, classifiers: splitTags(classifiers),
    }
    const errs = validateWord(input)
    setErrors(errs)
    if (errs.length) return
    const d = await findDuplicateWord(hanzi, pinyin, existing?.id)
    if (d) { setDup(d); return }
    setBusy(true)
    try {
      const w = await saveWord(input, existing)
      // An edit returns to the page it was opened from; a new one shows its page.
      if (existing) back(`/word/${w.id}`)
      else nav(`/word/${w.id}`, { replace: true })
    } finally { setBusy(false) }
  }

  const marked = pinyin.trim() ? numberedToMarked(pinyin) : ''
  const isBuiltin = existing?.source === 'hsk'

  return (
    <>
      <div className="flex items-center justify-between pt-4">
        <BackButton fallback="/vocab" label="Huỷ" />
      </div>
      <PageHeader eyebrow={existing ? 'Sửa từ' : 'Từ mới của bạn'} title={existing ? existing.hanzi : 'Thêm từ'} />
      <div className="space-y-3">
        {isBuiltin && (
          <p className="rounded-3xl bg-white/50 p-4 text-sm font-light ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
            Đây là từ có sẵn trong danh sách HSK. Sau khi sửa, bản cập nhật nội dung sẽ không ghi đè lên thay đổi của bạn. Tiến độ ôn tập vẫn được giữ nguyên.
          </p>
        )}
        <FormCard title="Từ">
          <Field label="Chữ Hán">
            <Input className="hanzi text-2xl" value={hanzi} onChange={(e) => setHanzi(e.target.value)} placeholder="学习" />
          </Field>
          <Field label="Pinyin" hint="Gõ dấu thanh hoặc số: xue2 xi2 → xué xí">
            <Input value={pinyin} onChange={(e) => setPinyin(e.target.value)} placeholder="xue2 xi2" autoCapitalize="none" />
          </Field>
          {marked && <p className="px-1 text-lg"><TonePinyin pinyin={marked} /></p>}
          <Field label="Nghĩa tiếng Anh (tuỳ chọn)">
            <Input value={meaningEn} onChange={(e) => setMeaningEn(e.target.value)} placeholder="to study" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cấp HSK">
              <select value={hsk} onChange={(e) => setHsk(e.target.value)} className={inputCls}>
                <option value="">Không</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>HSK {n}</option>)}
              </select>
            </Field>
            <Field label="Lượng từ">
              <Input className="hanzi" value={classifiers} onChange={(e) => setClassifiers(e.target.value)} placeholder="个, 本" />
            </Field>
          </div>
          <StarsPicker value={freq} onChange={setFreq} />
        </FormCard>
        <FormCard title="Nghĩa">
          <MeaningsEditor value={meanings} onChange={setMeanings} />
          <PosPicker value={pos} onChange={setPos} />
        </FormCard>
        <FormCard title="Thẻ và ghi chú">
          <TagsInput value={tags} onChange={setTags} table="words" />
          <Field label="Ghi chú">
            <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Mẹo nhớ, cách dùng…" />
          </Field>
        </FormCard>
        <FormCard title="Câu ví dụ">
          <ExamplesEditor value={examples} onChange={setExamples} />
        </FormCard>

        <Errors list={errors} />
        <Button variant="primary" disabled={busy} onClick={save}>{existing ? 'Lưu thay đổi' : 'Thêm từ'}</Button>

        {existing?.source === 'user' && (
          <Button variant="danger" onClick={() => setConfirm('delete')}>Xoá từ này</Button>
        )}
        {isBuiltin && existing?.edited && (
          <Button onClick={() => setConfirm('reset')}>Khôi phục bản gốc</Button>
        )}
      </div>

      {dup && (
        <Modal title="Đã có từ này" onClose={() => setDup(null)}>
          <p className="text-sm">
            <span className="hanzi">{dup.hanzi}</span> ({dup.pinyin}) đã có trong danh sách của bạn.
          </p>
          <div className="mt-4 space-y-2">
            <Link to={`/word/${dup.id}/edit`} replace className="btn-dark block py-3.5 text-center" onClick={() => setDup(null)}>Sửa từ đã có</Link>
            <Button onClick={() => setDup(null)}>Quay lại</Button>
          </div>
        </Modal>
      )}
      {confirm && existing && (
        <Modal title={confirm === 'delete' ? 'Xoá từ này?' : 'Khôi phục bản gốc?'} onClose={() => setConfirm(null)}>
          <p className="text-sm font-light">
            {confirm === 'delete'
              ? 'Từ, thẻ ôn tập và lịch sử ôn của từ này sẽ bị xoá. Bạn có thể lấy lại từ bản sao lưu tự động trong Cài đặt.'
              : 'Chữ, pinyin, nghĩa và ví dụ trở về bản gốc. Thẻ, ghi chú và tiến độ ôn tập được giữ lại.'}
          </p>
          <div className="mt-4 space-y-2">
            <Button
              variant={confirm === 'delete' ? 'danger' : 'primary'}
              onClick={async () => {
                if (confirm === 'delete') {
                  await takeSnapshot('Trước khi xoá từ ' + existing.hanzi)
                  await deleteWord(existing.id)
                  backPast(`/word/${existing.id}`, '/vocab')
                } else {
                  await resetToBuiltin('word', existing.id)
                  back(`/word/${existing.id}`)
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
