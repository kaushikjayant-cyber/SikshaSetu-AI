// Plain helpers and constants shared by the teacher screens (no components here).

// Categorical colours for classes (validated for colour-blind separation). Colour follows the class, never its rank.
export const CLASS_COLORS = ['#4338CA', '#0D9488', '#D97706', '#DB2777', '#0284C7']
export const classColor = (index) => CLASS_COLORS[index] || '#64748B'

export const STATUS_ORDER = ['needs_support', 'developing', 'secure', 'insufficient']

// Fallback thresholds — the real ones always come from the API `rules` when available.
const DEFAULT_RULES = { needs_support_below: 0.5, secure_at: 0.75 }

/** 0..1 accuracy → tone name, using the same thresholds as the gap rules. */
export function accuracyTone(v, rules = DEFAULT_RULES) {
  if (v === null || v === undefined) return 'neutral'
  if (v < (rules.needs_support_below ?? 0.5)) return 'red'
  if (v < (rules.secure_at ?? 0.75)) return 'amber'
  return 'green'
}

/** Integer percentage (already 0..100) → "72%" or "–". */
export const pctInt = (n) => (n === null || n === undefined ? '–' : `${n}%`)

export const TONE = {
  red: { text: 'text-red-700', pill: 'bg-red-50 text-red-800 ring-red-200', bar: '#DC2626', soft: 'bg-red-50' },
  amber: { text: 'text-amber-700', pill: 'bg-amber-50 text-amber-800 ring-amber-200', bar: '#D97706', soft: 'bg-amber-50' },
  green: { text: 'text-green-700', pill: 'bg-green-50 text-green-800 ring-green-200', bar: '#16A34A', soft: 'bg-green-50' },
  brand: { text: 'text-brand-700', pill: 'bg-brand-50 text-brand-700 ring-brand-100', bar: '#4338CA', soft: 'bg-brand-50' },
  accent: { text: 'text-accent-700', pill: 'bg-accent-50 text-accent-700 ring-accent-100', bar: '#0D9488', soft: 'bg-accent-50' },
  neutral: { text: 'text-slate-700', pill: 'bg-slate-100 text-slate-700 ring-slate-200', bar: '#94A3B8', soft: 'bg-slate-50' },
}

export const selectCls =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500'

export const linkCls = 'font-semibold text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded'

/** Worst evidenced status across a student's subjects (or one subject when subjectId is given). */
export function studentStatus(student, subjectId) {
  const ss = student.subject_status || {}
  if (subjectId) return ss[subjectId] || 'insufficient'
  const vals = Object.values(ss)
  for (const k of ['needs_support', 'developing', 'secure']) if (vals.includes(k)) return k
  return 'insufficient'
}

/** ISO datetime → "22 Dec, 5:00 pm" (or "–"). */
export function fmtDateTime(iso) {
  if (!iso) return '–'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '–'
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

/** ISO date → "19 Dec" (or "–"). */
export function fmtDate(iso) {
  if (!iso) return '–'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '–' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`
