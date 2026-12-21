// Small shared building blocks so every page uses the same card, stat tile, button and icon style.
// Icons are inline SVG paths (24x24, stroke) so the app works offline — no icon font needed.
const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  radar: 'M12 12m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5',
  quiz: 'M9 9a3 3 0 1 1 4 2.8c-.7.4-1 1-1 1.7M12 17h.01M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
  sun: 'M12 3v1.5M12 19.5V21M4.6 4.6l1.1 1.1M18.3 18.3l1.1 1.1M3 12h1.5M19.5 12H21M4.6 19.4l1.1-1.1M18.3 5.7l1.1-1.1M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  moon: 'M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  check: 'M5 12l5 5 9-10',
  school: 'M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5',
  bot: 'M5 9h14v10H5zM12 9V5M9 14h.01M15 14h.01M3 13v2M21 13v2',
  translate: 'M4 5h9M8.5 3v2M6 5c0 4 3 7 6 8M12 5c-1 4-4 7-8 9M14 20l4-9 4 9M15.5 17h5',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  send: 'M4 12l16-8-6 16-3-7z',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 1 2-2h13',
  chat: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.8c2 .7 3.2 2.5 3.5 5.2',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  flame: 'M12 22c4 0 7-2.7 7-6.6 0-3.4-2.3-5.6-4-7.4-.4 2-1.4 3-2.6 3.6C12.8 8.4 11.5 5 9 3c.3 3-2 5-3.2 7.1A7.3 7.3 0 0 0 5 15.4C5 19.3 8 22 12 22z',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  chevron: 'M9 6l6 6-6 6',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4',
  thumbUp: 'M7 11v9H4v-9zM7 11l4-8c1.7 0 2.5 1 2.5 2.5V9H19a2 2 0 0 1 2 2.3l-1.2 6.7A2 2 0 0 1 17.8 20H7',
  thumbDown: 'M7 13V4H4v9zM7 13l4 8c1.7 0 2.5-1 2.5-2.5V15H19a2 2 0 0 0 2-2.3l-1.2-6.7A2 2 0 0 0 17.8 4H7',
  plus: 'M12 5v14M5 12h14',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5',
  flask: 'M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10',
  calculator: 'M6 3h12v18H6zM9 7h6M9 11h.01M12 11h.01M15 11h.01M9 14h.01M12 14h.01M15 14h.01M9 17h.01M12 17h6',
  target: 'M12 12m-1 0a1 1 0 1 0 2 0 1 1 0 1 0-2 0M12 12m-5 0a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 12m-9 0a9 9 0 1 0 18 0 9 9 0 1 0-18 0',
  clock: 'M12 12m-9 0a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l3 2',
  alert: 'M12 3l10 18H2zM12 10v4M12 17h.01',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  search: 'M11 11m-7 0a7 7 0 1 0 14 0 7 7 0 1 0-14 0M20 20l-4-4',
  // Added for the shell / landing / login.
  dashboard: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c.8-4 4-6 8-6s7.2 2 8 6',
  lock: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 12m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  eyeOff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2',
  info: 'M12 12m-9 0a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 11v5M12 8h.01',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z',
  chevronDown: 'M6 9l6 6 6-6',
  chevronLeft: 'M15 6l-6 6 6 6',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  folder: 'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  heart: 'M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9z',
  globe: 'M12 12m-9 0a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  database: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
}

export function Icon({ name, className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      className={className} aria-hidden="true" focusable="false">
      <path d={PATHS[name] || PATHS.info} />
    </svg>
  )
}

/** Brand mark: graduation cap on indigo, with a teal "bridge" stroke (Setu = bridge). */
export function Logo({ className = 'h-9 w-9', inverted = false }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl ${inverted ? 'bg-white/15 text-white ring-1 ring-white/25' : 'bg-linear-to-br from-brand-600 to-brand-800 text-white shadow-sm shadow-brand-600/30'} ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-[58%] w-[58%]" aria-hidden="true" focusable="false">
        <path d="M2 9.5l10-5 10 5-10 5z" stroke="currentColor" />
        <path d="M6 11.6v4.6c0 1.6 2.7 3.3 6 3.3s6-1.7 6-3.3v-4.6" stroke={inverted ? '#99f6e4' : '#5eead4'} />
      </svg>
    </span>
  )
}

const HAS_PADDING = /(^|\s)p-\S/

/** White surface with border + soft shadow. Pass `hover` for clickable cards. Any `p-*` in className replaces the default padding. */
export function Card({ as: Tag = 'section', className = '', hover = false, children, ...rest }) {
  const pad = HAS_PADDING.test(className) ? '' : 'p-5'
  const lift = hover ? 'transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift' : ''
  return (
    <Tag className={`rounded-2xl border border-slate-200 bg-white shadow-card ${pad} ${lift} ${className}`} {...rest}>
      {children}
    </Tag>
  )
}

/**
 * Page title row. Title + optional one-line subtitle on the left, actions on the right (centred on the title line)
 * on desktop; stacked (title, subtitle, actions) on mobile. Always ends with mb-6, so follow it directly with content.
 */
export function PageHeader({ title, subtitle, actions, eyebrow }) {
  return (
    <header className="mb-6 animate-fade-in">
      {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-brand-600">{eyebrow}</p>}
      <div className="grid gap-x-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <h1 className="min-w-0 font-display text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:col-start-1 md:text-[1.75rem]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600 sm:col-start-1">{subtitle}</p>}
        {actions && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm sm:col-start-2 sm:row-start-1 sm:mt-0 sm:justify-end sm:self-center">
            {actions}
          </div>
        )}
      </div>
    </header>
  )
}

const TONES = {
  brand: { value: 'text-brand-700', chip: 'bg-brand-50 text-brand-600 ring-brand-100', bar: 'bg-brand-600' },
  accent: { value: 'text-accent-700', chip: 'bg-accent-50 text-accent-700 ring-accent-100', bar: 'bg-accent-600' },
  warn: { value: 'text-warning', chip: 'bg-warning-container text-warning ring-amber-200', bar: 'bg-amber-500' },
  danger: { value: 'text-danger', chip: 'bg-danger-container text-danger ring-red-200', bar: 'bg-red-600' },
  success: { value: 'text-success', chip: 'bg-success-container text-success ring-green-200', bar: 'bg-green-600' },
  neutral: { value: 'text-slate-900', chip: 'bg-slate-100 text-slate-600 ring-slate-200', bar: 'bg-slate-400' },
}

/** KPI tile. tone: brand | accent | warn | danger | success | neutral. Optional `icon` (an Icon name). */
export function StatCard({ label, value, hint, tone = 'brand', icon }) {
  const t = TONES[tone] || TONES.brand
  return (
    <div className="relative flex h-full min-h-[7.5rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
      <span className={`absolute inset-x-0 top-0 h-0.5 ${t.bar}`} aria-hidden="true" />
      {/* Fixed-height label row so values line up across a row whether or not a tile has an icon. */}
      <div className="flex min-h-9 items-start justify-between gap-3">
        <p className="pt-0.5 text-sm font-medium leading-snug text-slate-600">{label}</p>
        {icon && (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${t.chip}`}>
            <Icon name={icon} className="h-[18px] w-[18px]" />
          </span>
        )}
      </div>
      <p className={`mt-1 font-display text-3xl font-bold leading-none tracking-tight tabular-nums ${t.value}`}>{value}</p>
      {hint && <p className="mt-auto pt-2 text-xs leading-snug text-slate-500">{hint}</p>}
    </div>
  )
}

// Focus: buttons use the global :focus-visible outline from index.css (no per-component ring, so it never doubles up).
const btnBase =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60'

export const btnPrimary =
  `${btnBase} bg-brand-600 text-white shadow-sm shadow-brand-600/20 hover:bg-brand-700 hover:shadow-md hover:shadow-brand-600/25`
export const btnSecondary =
  `${btnBase} border border-slate-300 bg-white text-slate-800 shadow-sm hover:border-slate-400 hover:bg-slate-50`
export const btnGhost =
  `${btnBase} text-slate-700 hover:bg-slate-100`
export const btnAccent =
  `${btnBase} bg-accent-600 text-white shadow-sm hover:bg-accent-700`

/* ---------- Extra primitives ---------- */

const BADGE_TONES = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-200',
  accent: 'bg-accent-50 text-accent-700 ring-accent-200',
  warn: 'bg-warning-container text-warning ring-amber-200',
  danger: 'bg-danger-container text-danger ring-red-200',
  success: 'bg-success-container text-success ring-green-200',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
}

export function Badge({ tone = 'neutral', icon, className = '', children }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${BADGE_TONES[tone] || BADGE_TONES.neutral} ${className}`}>
      {icon && <Icon name={icon} className="h-3.5 w-3.5" />}
      {children}
    </span>
  )
}

/** value: 0..1 (null shows an empty track). `label` is the accessible name. */
export function ProgressBar({ value, tone = 'brand', label, className = '' }) {
  const v = value == null ? 0 : Math.max(0, Math.min(1, value))
  const bar = (TONES[tone] || TONES.brand).bar
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-100 ${className}`} role="progressbar"
      aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value == null ? undefined : Math.round(v * 100)}>
      <div className={`h-full rounded-full ${bar} transition-[width] duration-500`} style={{ width: `${v * 100}%` }} />
    </div>
  )
}

export function SectionTitle({ title, subtitle, action, as: Tag = 'h2' }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <Tag className="font-display text-lg font-semibold text-slate-900">{title}</Tag>
        {subtitle && <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function EmptyState({ icon = 'sparkle', title, children, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-5 py-8 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon name={icon} className="h-5 w-5" /></span>
      {title && <p className="mt-3 text-sm font-semibold text-slate-900">{title}</p>}
      {children && <div className="mt-1 max-w-sm text-sm text-slate-600">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

const initials = (name = '') =>
  name.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?'

export function Avatar({ name, className = 'h-10 w-10 text-sm' }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand-100 to-accent-100 font-display font-bold text-brand-700 ring-2 ring-white ${className}`} aria-hidden="true">
      {initials(name)}
    </span>
  )
}

/** Simple accessible tab bar. tabs: [{id, label}]. */
export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${value === t.id ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
          {t.label}
        </button>
      ))}
    </div>
  )
}
