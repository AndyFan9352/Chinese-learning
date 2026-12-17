import { Component, type ReactNode } from 'react'

/** Shows what went wrong instead of a blank screen, with a way back. */
export default class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="card mt-6 p-5">
        <p className="text-xl font-light">Đã có lỗi khi mở trang này</p>
        <p className="mt-2 text-sm font-light text-stone-600 dark:text-slate-300">
          Dữ liệu học của bạn vẫn an toàn. Hãy chụp màn hình phần dưới đây gửi lại để sửa lỗi.
        </p>
        <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap rounded-2xl bg-white/60 p-3 text-xs dark:bg-white/5">
          {error.name}: {error.message}
        </pre>
        <div className="mt-4 flex gap-2">
          <button className="btn-dark flex-1 py-3" onClick={() => location.reload()}>Tải lại</button>
          <a className="btn-soft flex-1 py-3 text-center" href="#/">Về Hôm nay</a>
        </div>
      </div>
    )
  }
}
