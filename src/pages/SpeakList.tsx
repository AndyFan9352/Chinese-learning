import { Link } from 'react-router-dom'
import BookmarkButton from '../components/BookmarkButton'
import PageHeader from '../components/PageHeader'
import SavedLink from '../components/SavedLink'
import StudySwitch from '../components/StudySwitch'
import { useBookmarks } from '../db/bookmarks'
import { useSpeaking } from './useSpeaking'

/** Speaking lessons, one per topic. */
export default function SpeakList() {
  const { lessons, error } = useSpeaking()
  const saved = useBookmarks('speak')
  const rowCls = 'flex items-center gap-3 px-4 py-3'
  return (
    <>
      <StudySwitch />
      <PageHeader title="Nói" sub={lessons ? `Hội thoại theo ${lessons.length} chủ đề` : 'Hội thoại theo chủ đề'} action={<SavedLink type="speak" />} />
      {error ? (
        <p className="card p-4 text-sm">Không tải được bài. Hãy mở ứng dụng khi có mạng một lần.</p>
      ) : !lessons ? (
        <p className="card p-4 text-sm">Đang tải…</p>
      ) : (
        <ul className="card overflow-hidden">
          {lessons.map((l, i) => {
            const ready = l.conversations.length > 0
            const text = (
              <>
                <span className="w-6 shrink-0 text-right text-sm text-stone-400">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{l.topic}</span>
                  <span className="block truncate text-sm text-stone-500 dark:text-slate-400">
                    <span className="hanzi">{l.title}</span>
                    {ready && <span className="ml-2 text-xs text-stone-400">· {l.conversations.length} hội thoại · {l.words.length} từ</span>}
                  </span>
                </span>
              </>
            )
            return (
              <li key={l.id} className="border-b border-stone-100 last:border-0 dark:border-slate-800">
                {ready ? (
                  <Link to={`/speak/${l.id}`} className={`${rowCls} active:bg-white/60 dark:active:bg-white/5`}>
                    {text}
                    <BookmarkButton type="speak" itemId={l.id} on={saved.has(l.id)} />
                  </Link>
                ) : (
                  <div className={`${rowCls} opacity-60`}>{text}<span className="shrink-0 text-xs text-stone-500 dark:text-slate-400">Sắp có</span></div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
