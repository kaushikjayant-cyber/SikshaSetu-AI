import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { ErrorBox } from './Status'
import { Icon } from './ui'

const IV_LABEL = { suggested: 'Suggested', planned: 'Planned', done: 'Done', dismissed: 'Dismissed' }
const IV_CLS = {
  suggested: 'bg-amber-50 text-amber-800 ring-amber-200',
  planned: 'bg-brand-50 text-brand-700 ring-brand-100',
  done: 'bg-green-50 text-green-800 ring-green-200',
  dismissed: 'bg-slate-100 text-slate-600 ring-slate-200',
}
const ACTIONS = [
  ['planned', 'Plan it', 'calendar'],
  ['done', 'Mark done', 'check'],
  ['dismissed', 'Dismiss', 'close'],
  ['suggested', 'Reset', 'history'],
]

export function InterventionStatus({ status }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${IV_CLS[status]}`}>{IV_LABEL[status]}</span>
}

/** Plan / done / dismiss / reset buttons. PATCH /teacher/interventions/{id}. Nothing happens to students automatically. */
export function InterventionControls({ iv, onChange, size = 'sm' }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function set(status) {
    setBusy(true); setErr('')
    try { await api(`/teacher/interventions/${iv.id}`, { method: 'PATCH', body: { status } }); onChange() }
    catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={`Decide on the suggestion for ${iv.topic}`}>
        {ACTIONS.filter(([s]) => s !== iv.status).map(([s, label, icon]) => (
          <button key={s} type="button" disabled={busy} onClick={() => set(s)}
            className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'} ${s === 'planned' ? 'border-brand-600 bg-brand-600 text-white hover:bg-brand-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'}`}>
            <Icon name={icon} className="h-3.5 w-3.5" />{label}
          </button>
        ))}
      </div>
      {err && <div className="mt-2"><ErrorBox message={err} /></div>}
    </div>
  )
}

/** Compact "Suggested intervention" box used inside a topic card. */
export function InterventionBox({ iv, onChange }) {
  return (
    <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700"><Icon name="bulb" className="h-3.5 w-3.5" />Suggested intervention</p>
        <InterventionStatus status={iv.status} />
      </div>
      <p className="mt-1.5 text-sm text-slate-700">{iv.note}</p>
      <div className="mt-3"><InterventionControls iv={iv} onChange={onChange} /></div>
    </div>
  )
}

// Suggestions only — nothing happens automatically. The teacher marks each one Planned / Done / Dismissed.
export default function Interventions({ items, classId, onChange, title = 'Suggested interventions' }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-4 font-display text-lg font-semibold text-slate-900">{title}</h2>
      {items.length === 0 && <p className="text-sm text-slate-500">No class-wide gaps right now.</p>}
      <ul className="space-y-4">
        {items.map((iv) => (
          <li key={iv.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-base font-semibold text-slate-900">{iv.topic} <span className="text-sm font-normal text-slate-500">· {iv.chapter}</span></p>
              <InterventionStatus status={iv.status} />
            </div>
            <p className="mt-1.5 text-sm text-slate-700">{iv.note}</p>
            {iv.students.length > 0 && (
              <p className="mt-2 text-sm text-slate-600">
                <span className="font-medium text-slate-700">Students: </span>
                {iv.students.map((s, i) => (
                  <span key={s.id}>{i > 0 && ', '}<Link className="text-brand-700 hover:underline" to={`/teacher/classes/${classId}/students/${s.id}`}>{s.name}</Link></span>
                ))}
              </p>
            )}
            <div className="mt-3"><InterventionControls iv={iv} onChange={onChange} size="md" /></div>
          </li>
        ))}
      </ul>
    </section>
  )
}
