import { NavLink } from 'react-router-dom'

/** Grammar, reading, listening, speaking, fill-in and stories share the 语 tab. */
export default function StudySwitch() {
  const cls = ({ isActive }: { isActive: boolean }) =>
    `flex-auto whitespace-nowrap rounded-full px-0.5 py-2.5 text-center text-[clamp(11px,3.3vw,13px)] ${isActive ? 'bg-stone-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-600 dark:text-slate-300'}`
  return (
    <div className="mt-5 flex rounded-full bg-white/50 p-1 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
      <NavLink to="/grammar" end className={cls}>Ngữ pháp</NavLink>
      <NavLink to="/reading" className={cls}>Bài đọc</NavLink>
      <NavLink to="/listen" className={cls}>Nghe</NavLink>
      <NavLink to="/speak" className={cls}>Nói</NavLink>
      <NavLink to="/cloze" className={cls}>Điền từ</NavLink>
      <NavLink to="/story" className={cls}>Truyện</NavLink>
    </div>
  )
}
