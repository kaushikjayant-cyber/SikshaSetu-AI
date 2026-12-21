// Subject look-up (icon + colours) and small number helpers shared by the student pages.
const THEMES = {
  math: { icon: 'calculator', tile: 'bg-brand-100 text-brand-700', bar: 'bg-brand-600', ring: '#4338ca', soft: 'from-brand-50' },
  science: { icon: 'flask', tile: 'bg-accent-100 text-accent-700', bar: 'bg-accent-600', ring: '#0d9488', soft: 'from-accent-50' },
  other: { icon: 'book', tile: 'bg-slate-100 text-slate-700', bar: 'bg-slate-600', ring: '#475569', soft: 'from-slate-50' },
}

export function subjectTheme(name = '') {
  const n = name.toLowerCase()
  if (n.includes('math')) return THEMES.math
  if (n.includes('science') || n.includes('physics') || n.includes('chemistry') || n.includes('biology')) return THEMES.science
  return THEMES.other
}

// 0..1 -> 0..100 (or null)
export const toPct = (v) => (v === null || v === undefined ? null : Math.round(v * 100))

// "Aarav (demo)" -> "Aarav"
export const firstName = (name = '') => name.replace(/\s*\(demo\)\s*/i, '').trim().split(/\s+/)[0] || 'there'

export function greeting(date = new Date()) {
  const h = date.getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

// Mean accuracy over topics that have enough evidence (same rule the backend uses for subject mastery).
export function overallMastery(subjects = []) {
  const acc = subjects.flatMap((s) => s.chapters.flatMap((c) => c.topics))
    .filter((t) => t.status !== 'insufficient' && t.accuracy !== null && t.accuracy !== undefined)
    .map((t) => t.accuracy)
  return acc.length ? acc.reduce((a, b) => a + b, 0) / acc.length : null
}

export const STATUS_ORDER = { needs_support: 0, developing: 1, insufficient: 2, secure: 3 }

export const shortDate = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

// Assignment dates are UTC; some responses omit the offset, so treat those as UTC too.
export function parseUtc(iso) {
  if (!iso) return null
  const d = new Date(/[zZ]$|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`)
  return Number.isNaN(d.getTime()) ? null : d
}

// "22 Dec, 5:00 pm"
export function dateTime(iso) {
  const d = parseUtc(iso)
  return d ? d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''
}

const DAY_MS = 24 * 60 * 60 * 1000

// Due-date label + urgency for an assignment ({due_at, status}). tone: none | normal | soon | missed | done
// An assignment closes at its due date; one not submitted by then is "missed" and can no longer be started.
export function dueInfo(a, now = Date.now()) {
  const d = parseUtc(a.due_at)
  if (!d) return { label: 'No due date', tone: a.status === 'submitted' ? 'done' : 'none' }
  if (a.status === 'submitted') return { label: `Due ${dateTime(a.due_at)}`, tone: 'done' }
  const left = d.getTime() - now
  if (a.status === 'overdue' || left <= 0) return { label: `Closed ${dateTime(a.due_at)}`, tone: 'missed' }
  return { label: `Due ${dateTime(a.due_at)}`, tone: left < DAY_MS ? 'soon' : 'normal' }
}

// Still open for submission (not submitted and not past the due date).
export const isOpen = (a, now = Date.now()) => a.status !== 'submitted' && dueInfo(a, now).tone !== 'missed'
