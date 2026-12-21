// English / हिन्दी switch for tutor answers.
export default function LanguageToggle({ value, onChange, size = 'md' }) {
  const pad = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm'
  const btn = (code, label, lang) => (
    <button type="button" onClick={() => onChange(code)} aria-pressed={value === code} lang={lang}
      className={`rounded-lg font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${pad} ${value === code ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white'}`}>
      {label}
    </button>
  )
  return (
    <div role="group" aria-label="Answer language" className="inline-flex gap-0.5 rounded-xl bg-slate-100 p-1">
      {btn('en', 'English', 'en')}{btn('hi', 'हिन्दी', 'hi')}
    </div>
  )
}
