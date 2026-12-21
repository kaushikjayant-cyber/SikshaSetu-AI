// One place for status colours + wording. Colour is never the only signal: every badge has text and an icon.
// `color` is used by charts (Recharts fills, stacked bars); `cls` by pills; `dot` by small legends.
export const STATUS = {
  needs_support: { label: 'Needs support', icon: '▲', cls: 'bg-danger-container text-danger ring-red-200', dot: 'bg-red-600', color: '#dc2626' },
  developing: { label: 'Developing', icon: '●', cls: 'bg-warning-container text-warning ring-amber-200', dot: 'bg-amber-500', color: '#d97706' },
  secure: { label: 'Secure', icon: '✓', cls: 'bg-success-container text-success ring-green-200', dot: 'bg-green-600', color: '#059669' },
  insufficient: { label: 'Not enough evidence', icon: '–', cls: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400', color: '#94a3b8' },
}

export default function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.insufficient
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.cls}`}>
      <span aria-hidden="true" className="text-[0.6rem] leading-none">{s.icon}</span>{s.label}
    </span>
  )
}

export const pct = (v) => (v === null || v === undefined ? '–' : `${Math.round(v * 100)}%`)
