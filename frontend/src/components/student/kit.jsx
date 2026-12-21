// Small visual building blocks for the student pages (all components; helpers live in theme.js).
import { Link } from 'react-router-dom'
import { Icon } from '../ui'
import { STATUS } from '../StatusBadge'
import { subjectTheme, toPct } from './theme'
import { chartColor, chartColors, useTheme } from '../../theme'

export function SubjectIcon({ name, className = 'h-11 w-11', iconClass = 'h-6 w-6' }) {
  const t = subjectTheme(name)
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl ${t.tile} ${className}`} aria-hidden="true">
      <Icon name={t.icon} className={iconClass} />
    </span>
  )
}

export function ProgressBar({ value, barClass = 'bg-brand-600', label, className = 'h-2' }) {
  const p = toPct(value) ?? 0
  return (
    <div className={`w-full overflow-hidden rounded-full bg-slate-100 ${className}`} role="progressbar"
      aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${barClass}`} style={{ width: `${p}%` }} />
    </div>
  )
}

// Donut showing a 0..1 value. Shows "–" when there is not enough evidence yet.
export function MasteryRing({ value, size = 88, stroke = 9, color = '#4338ca', label = 'Mastery' }) {
  const { dark } = useTheme()
  const p = toPct(value)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${p === null ? 'not enough evidence yet' : `${p}%`}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={chartColors(dark).track} strokeWidth={stroke} />
        {p !== null && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={chartColor(color, dark)} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} className="transition-[stroke-dashoffset] duration-700" />
        )}
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
        <span className="font-display text-xl font-bold tabular-nums text-slate-900" style={{ fontSize: size < 70 ? 14 : undefined }}>{p === null ? '–' : `${p}%`}</span>
        {size >= 80 && <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{label}</span>}
      </span>
    </div>
  )
}

const COUNT_ORDER = ['needs_support', 'developing', 'secure', 'insufficient']

// Pills like "▲ 2 Needs support · ● 2 Developing · ✓ 5 Secure". Hides zero counts unless `showZero`.
export function StatusCounts({ counts = {}, showZero = false, className = '' }) {
  return (
    <ul className={`flex flex-wrap gap-1.5 ${className}`} aria-label="Topic status counts">
      {COUNT_ORDER.filter((k) => showZero || counts[k] > 0).map((k) => (
        <li key={k} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[k].cls}`}>
          <span aria-hidden="true">{STATUS[k].icon}</span><span className="tabular-nums font-semibold">{counts[k] || 0}</span> {STATUS[k].label}
        </li>
      ))}
    </ul>
  )
}

// One thin stacked bar of topic statuses (with text equivalents via StatusCounts next to it).
export function StatusStrip({ counts = {}, className = 'h-2' }) {
  const total = COUNT_ORDER.reduce((s, k) => s + (counts[k] || 0), 0)
  if (!total) return null
  return (
    <div className={`flex w-full gap-0.5 overflow-hidden rounded-full ${className}`} aria-hidden="true">
      {COUNT_ORDER.filter((k) => counts[k] > 0).map((k) => (
        <span key={k} style={{ width: `${(counts[k] / total) * 100}%`, background: STATUS[k].color }} />
      ))}
    </div>
  )
}

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 rounded text-sm font-medium text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
      <Icon name="chevron" className="h-4 w-4 rotate-180" />{children}
    </Link>
  )
}

export function Panel({ title, icon, action, children, className = '', as: Tag = 'section', ...rest }) {
  return (
    <Tag className={`relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`} {...rest}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && (
            <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold text-slate-900">
              {icon && <Icon name={icon} className="h-5 w-5 shrink-0 text-brand-600" />}{title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </Tag>
  )
}

export function KpiTile({ label, value, hint, icon, iconClass = 'text-brand-600 bg-brand-50' }) {
  return (
    <div className="flex h-full flex-col justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-sm font-medium text-slate-600">{label}</span>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconClass}`}><Icon name={icon} className="h-5 w-5" /></span>
      </div>
      <p className="font-display text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

export function Skeleton({ className = 'h-24' }) {
  return <div className={`animate-pulse rounded-2xl bg-slate-200/70 ${className}`} aria-hidden="true" />
}

// Page wrapper for student pages: even vertical rhythm, plus room at the bottom so the floating
// "Ask a doubt" button never covers the last row of content.
export function PageBody({ children, className = '' }) {
  return <div className={`space-y-6 pb-20 ${className}`}>{children}</div>
}

const DUE_TONES = {
  missed: 'bg-danger-container text-danger ring-red-200',
  soon: 'bg-warning-container text-warning ring-amber-200',
}

// Small pills for an assignment: "Missed" / "Due soon" / "Compulsory".
export function AssignmentPills({ due, compulsory }) {
  const pill = 'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset'
  return (
    <>
      {due.tone === 'missed' && <span className={`${pill} ${DUE_TONES.missed}`}><Icon name="alert" className="h-3.5 w-3.5" />Missed</span>}
      {due.tone === 'soon' && <span className={`${pill} ${DUE_TONES.soon}`}><Icon name="clock" className="h-3.5 w-3.5" />Due soon</span>}
      {compulsory && <span className={`${pill} bg-brand-50 text-brand-700 ring-brand-200`}>Compulsory</span>}
    </>
  )
}
