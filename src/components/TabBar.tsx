import { NavLink, useLocation } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Hôm nay', icon: '今' },
  { to: '/vocab', label: 'Từ vựng', icon: '词' },
  { to: '/review', label: 'Ôn tập', icon: '复' },
  { to: '/grammar', label: 'Ngữ pháp', icon: '语' },
  { to: '/progress', label: 'Tiến độ', icon: '进' },
  { to: '/settings', label: 'Cài đặt', icon: '设' },
]

// Detail pages belong to a tab too.
const ALSO_ACTIVE: Record<string, string[]> = { '/': ['/saved'], '/vocab': ['/word/', '/search'], '/grammar': ['/reading', '/listen', '/speak', '/cloze', '/story'] }

/** The 语 tab names the part you are in. */
function subLabel(path: string) {
  if (path.startsWith('/reading')) return 'Bài đọc'
  if (path.startsWith('/listen')) return 'Nghe'
  if (path.startsWith('/speak')) return 'Nói'
  if (path.startsWith('/cloze')) return 'Điền từ'
  if (path.startsWith('/story')) return 'Truyện'
  return 'Ngữ pháp'
}

/** Floating pill bar: round icons, the current tab grows into a black pill with its name. */
export default function TabBar() {
  const { pathname } = useLocation()
  const active = (to: string) =>
    (to === '/' ? pathname === '/' : pathname.startsWith(to)) || !!ALSO_ACTIVE[to]?.some((p) => pathname.startsWith(p))
  return (
    <nav className="tabbar pb-safe pointer-events-none fixed inset-x-0 bottom-0 flex justify-center px-2 pb-3">
      <ul
        className="pointer-events-auto mb-1 flex items-center gap-1 rounded-full bg-white/65 p-1.5 shadow-[0_12px_30px_-12px_rgba(30,60,110,0.45)] ring-1 ring-white backdrop-blur-xl dark:bg-slate-900/70 dark:ring-white/10"
      >
        {tabs.map((t) => {
          const on = active(t.to)
          return (
            <li key={t.to}>
              <NavLink
                to={t.to}
                aria-label={t.label}
                className={`flex h-11 items-center justify-center gap-1.5 rounded-full transition-all ${
                  on
                    ? 'bg-stone-900 px-3.5 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'w-11 bg-white/70 text-stone-600 ring-1 ring-white dark:bg-white/5 dark:text-slate-300 dark:ring-white/10'
                }`}
              >
                <span className="hanzi text-lg leading-none">{t.icon}</span>
                {on && <span className="whitespace-nowrap text-sm font-medium">{t.to === '/grammar' ? subLabel(pathname) : t.label}</span>}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
