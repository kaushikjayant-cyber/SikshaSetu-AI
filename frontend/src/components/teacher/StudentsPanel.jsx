import { useState } from 'react'
import { Link } from 'react-router-dom'
import StatusBadge from '../StatusBadge'
import { Icon } from '../ui'
import { EmptyState } from './kit'
import { linkCls, pctInt, selectCls, studentStatus } from './format'

// Students tab: searchable table with each student's status per subject (worst evidenced topic in that subject).
export default function StudentsPanel({ ov }) {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const term = q.trim().toLowerCase()
  const rows = ov.students
    .filter((s) => !term || s.name.toLowerCase().includes(term))
    .filter((s) => !status || studentStatus(s) === status)

  return (
    <section className="space-y-4" aria-label="Students">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600" aria-live="polite">Showing {rows.length} of {ov.students.length} students</p>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1 sm:flex-none">
            <span className="sr-only">Search students</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name"
              className={`${selectCls} w-full pl-9 sm:w-56`} />
          </label>
          <label>
            <span className="sr-only">Filter by overall status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls}>
              <option value="">All statuses</option>
              <option value="needs_support">May need support</option>
              <option value="developing">Developing</option>
              <option value="secure">Secure</option>
              <option value="insufficient">Not enough evidence</option>
            </select>
          </label>
        </div>
      </div>

      {rows.length === 0 ? <EmptyState icon="search" title="No students match" /> : (
        <div className="relative overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Students in Class {ov.class.name}</caption>
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-5 py-3">Student</th>
                {ov.subjects.map((s) => <th key={s.id} scope="col" className="whitespace-nowrap px-3 py-3">{s.name}</th>)}
                <th scope="col" className="whitespace-nowrap px-3 py-3 text-right">Avg score</th>
                <th scope="col" className="px-3 py-3 text-right">Quizzes</th>
                <th scope="col" className="px-3 py-3" title="Topics below the needs-support line">Weak topics</th>
                <th scope="col" className="px-5 py-3"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-900">{s.name}</td>
                  {ov.subjects.map((sub) => <td key={sub.id} className="px-3 py-3"><StatusBadge status={s.subject_status?.[sub.id] || 'insufficient'} /></td>)}
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">{pctInt(s.avg_score_pct)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-600">{s.attempts}</td>
                  <td className="px-3 py-3 text-xs text-slate-600">
                    {s.needs_support_topics.length === 0 ? '–' : <span title={s.needs_support_topics.join(', ')}>{s.needs_support_topics.length} topic{s.needs_support_topics.length === 1 ? '' : 's'}</span>}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    <Link to={`/teacher/classes/${ov.class.id}/students/${s.id}`} className={linkCls} aria-label={`View ${s.name}`}>View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
