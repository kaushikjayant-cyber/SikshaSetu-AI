// Shared loading + error states. Both are compact so they also fit inside cards.
export function Loading({ text = 'Loading…' }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 py-6 text-sm font-medium text-slate-500">
      <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-brand-100 border-t-brand-600" aria-hidden="true" />
      {text}
    </div>
  )
}

export function ErrorBox({ message }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
        className="mt-px h-5 w-5 shrink-0 text-danger" aria-hidden="true" focusable="false">
        <path d="M12 12m-9 0a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 8v5M12 16h.01" />
      </svg>
      <p className="min-w-0 leading-relaxed">{message}</p>
    </div>
  )
}
