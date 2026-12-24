import { NavLink } from 'react-router-dom'

/** Grammar, reading, listening, speaking and fill-in share the 语 tab. */
export default function StudySwitch() {
  const cls = ({ isActive }: { isActive: boolean }) =>
    `min-w-0 flex-1 whitespace-nowrap rounded-full py-2.5 text-center text-[13px] ${isActive ? 'bg-stone-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-600 dark:text-slate-300'}`
  return (
    <div className="mt-5 flex rounded-full bg-white/50 p-1 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
      <NavLink to="/grammar" end className={cls}>Ngữ pháp</NavLink>
      <NavLink to="/reading" className={cls}>Bài đọc</NavLink>
      <NavLink to="/listen" className={cls}>Nghe</NavLink>
      <NavLink to="/speak" className={cls}>Nói</NavLink>
      <NavLink to="/cloze" className={cls}>Điền từ</NavLink>
    </div>
  )
}
