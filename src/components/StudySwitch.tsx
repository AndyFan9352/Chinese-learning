import { NavLink } from 'react-router-dom'

/** Grammar and readings share the 语 tab. */
export default function StudySwitch() {
  const cls = ({ isActive }: { isActive: boolean }) =>
    `flex-1 rounded-full py-2.5 text-center text-sm ${isActive ? 'bg-stone-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900' : 'text-stone-600 dark:text-slate-300'}`
  return (
    <div className="mt-5 flex rounded-full bg-white/50 p-1 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
      <NavLink to="/grammar" end className={cls}>Ngữ pháp</NavLink>
      <NavLink to="/reading" className={cls}>Bài đọc</NavLink>
    </div>
  )
}
