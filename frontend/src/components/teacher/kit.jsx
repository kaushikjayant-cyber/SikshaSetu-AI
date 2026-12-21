// Shared building blocks for the teacher screens (cards, meters, pills, tabs, the gap-rules panel).
import { useRef } from 'react'
import { STATUS } from '../StatusBadge'
import { Icon } from '../ui'
import { STATUS_ORDER, TONE } from './format'
import { chartColor, useTheme } from '../../theme'

export function Pill({ tone = 'neutral', icon, children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE[tone].pill} ${className}`}>
      {icon && <span aria-hidden="true">{icon}</span>}{children}
    </span>
  )
}

/** White card with an optional header row (title, subtitle, action on the right). */
export function SectionCard({ title, subtitle, icon, action, children, className = '', bodyClass = 'p-5', as: Tag = 'section', headingLevel = 2 }) {
  const H = `h${headingLevel}`
  return (
    <Tag className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {title && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {icon && <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Icon name={icon} className="h-4 w-4" /></span>}
            <div className="min-w-0">
              <H className="font-display text-base font-semibold text-slate-900">{title}</H>
              {subtitle && <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="shrink-0 text-sm">{action}</div>}
        </header>
      )}
      <div className={`flex-1 ${bodyClass}`}>{children}</div>
    </Tag>
  )
}

/** KPI tile in the Stitch style: label + icon on top, big number, hint/link below. */
export function KpiCard({ label, value, hint, icon, tone = 'brand', valueTone, children }) {
  return (
    <div className="flex h-full min-h-[8.5rem] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex min-h-8 items-start justify-between gap-2">
        <p className="pt-1.5 text-sm font-medium leading-snug text-slate-600">{label}</p>
        {icon && <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${TONE[tone].soft} ${TONE[tone].text}`}><Icon name={icon} className="h-4 w-4" /></span>}
      </div>
      <p className={`mt-3 font-display text-3xl font-bold leading-none tabular-nums ${valueTone ? TONE[valueTone].text : 'text-slate-900'}`}>{value}</p>
      {(hint || children) && (
        <div className="mt-auto pt-3 text-xs text-slate-500">
          {hint && <p className="line-clamp-2">{hint}</p>}
          {children}
        </div>
      )}
    </div>
  )
}

/** Horizontal meter for a 0..1 value. Always paired with a visible text value. */
export function Meter({ value, color, label, className = 'h-2' }) {
  const { dark } = useTheme()
  const w = value === null || value === undefined ? 0 : Math.max(0, Math.min(1, value)) * 100
  return (
    <div className={`w-full overflow-hidden rounded-full bg-slate-100 ${className}`} role="meter" aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(w)}>
      <div className="h-full rounded-full transition-all" style={{ width: `${w}%`, background: chartColor(color, dark) }} />
    </div>
  )
}

/** Stacked status bar: needs support / developing / secure / not enough evidence, each segment = students. */
export function StatusStack({ counts, total, className = 'h-2.5' }) {
  const sum = total || STATUS_ORDER.reduce((n, k) => n + (counts[k] || 0), 0)
  const label = STATUS_ORDER.map((k) => `${counts[k] || 0} ${STATUS[k].label.toLowerCase()}`).join(', ')
  return (
    <div className={`flex w-full gap-0.5 overflow-hidden rounded-full bg-slate-100 ${className}`} role="img" aria-label={label}>
      {sum > 0 && STATUS_ORDER.map((k) => counts[k] > 0 && (
        <div key={k} title={`${STATUS[k].label}: ${counts[k]}`} style={{ width: `${(counts[k] / sum) * 100}%`, background: STATUS[k].color }} />
      ))}
    </div>
  )
}

export function StatusLegend({ counts, className = '' }) {
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 ${className}`}>
      {STATUS_ORDER.map((k) => (
        <li key={k} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: STATUS[k].color }} aria-hidden="true" />
          {STATUS[k].label}{counts && <>: <b className="tabular-nums text-slate-800">{counts[k] || 0}</b></>}
        </li>
      ))}
    </ul>
  )
}

export function EmptyState({ icon = 'check', title, children, action }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-500 shadow-sm"><Icon name={icon} /></span>
      <p className="font-semibold text-slate-800">{title}</p>
      {children && <div className="max-w-md text-sm text-slate-600">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

/** "How gaps are flagged": the real thresholds from the API, collapsed by default. */
export function RulesPanel({ rules }) {
  if (!rules) return null
  const p = (v) => `${Math.round(v * 100)}%`
  const items = [
    `Based on each student's last ${rules.window} answers per topic.`,
    `A label needs at least ${rules.min_responses} answers from ${rules.min_attempts} quizzes; otherwise "not enough evidence".`,
    `Below ${p(rules.needs_support_below)} needs support · ${p(rules.needs_support_below)}–${Math.round(rules.secure_at * 100) - 1}% developing · ${p(rules.secure_at)}+ secure.`,
    `Class-wide gap: at least ${p(rules.class_gap_share)} of evidenced students (and ${rules.min_class_students}+ students) need support.`,
  ]
  return (
    <details className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded text-sm font-semibold text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2"><Icon name="info" className="h-4 w-4 text-slate-500" />How gaps are flagged</span>
        <Icon name="chevronDown" className="h-4 w-4 text-slate-500 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
        {items.map((text) => <li key={text}>{text}</li>)}
      </ul>
    </details>
  )
}

/** Accessible tablist (arrow keys, Home/End). `tabs` = [{id, label, icon, count}]. */
export function Tabs({ tabs, value, onChange, idPrefix = 'tab', label }) {
  const refs = useRef({})
  function onKey(e, i) {
    const keys = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }
    if (!(e.key in keys)) return
    e.preventDefault()
    const next = tabs[(keys[e.key] + tabs.length) % tabs.length]
    onChange(next.id)
    refs.current[next.id]?.focus()
  }
  return (
    <div role="tablist" aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200 px-1 [scrollbar-width:none]">
      {tabs.map((t, i) => {
        const active = t.id === value
        return (
          <button key={t.id} ref={(el) => { refs.current[t.id] = el }} type="button" role="tab" id={`${idPrefix}-${t.id}`}
            aria-selected={active} aria-controls={`${idPrefix}-panel-${t.id}`} tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)} onKeyDown={(e) => onKey(e, i)}
            className={`-mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 ${active ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'}`}>
            {t.icon && <Icon name={t.icon} className="h-4 w-4" />}{t.label}
            {t.count !== undefined && t.count !== null && (
              <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-600'}`}>{t.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
