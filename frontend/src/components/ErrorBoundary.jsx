import { Component } from 'react'

// Last line of defence: a crash in one page shows a friendly message instead of a blank screen.
export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div role="alert" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-8 shadow-card">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-container text-danger" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
              <path d="M12 3l10 18H2zM12 10v4M12 17h.01" />
            </svg>
          </span>
          <h1 className="mt-4 font-display text-xl font-bold text-slate-900">Something went wrong</h1>
          <p className="mt-2 text-sm text-slate-600">Please reload the page. If it keeps happening, tell your teacher.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => window.location.reload()}
              className="rounded-xl bg-brand-600 px-4 py-2 min-h-10 text-sm font-semibold text-white hover:bg-brand-700">
              Reload page
            </button>
            <button type="button" onClick={() => window.location.assign('/')}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 min-h-10 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              Back to start
            </button>
          </div>
        </div>
      </div>
    )
  }
}
