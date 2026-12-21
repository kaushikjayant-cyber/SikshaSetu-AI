import { Link } from 'react-router-dom'
import { Icon } from '../ui'
import { Meter, Pill } from './kit'
import { accuracyTone, fmtDateTime, pctInt, TONE } from './format'

// Shared pieces for class assignments (data = items of GET /teacher/assignments).

export function DueLabel({ a }) {
  if (!a.due_at) return <span className="text-slate-500">No due date</span>
  return <span className={a.overdue ? 'text-slate-500' : 'text-slate-700'}>{fmtDateTime(a.due_at)}</span>
}

export function AssignmentBadges({ a }) {
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {a.overdue && <Pill icon="■">Closed</Pill>}
      {a.compulsory && <Pill tone="brand">Compulsory</Pill>}
    </span>
  )
}

export function Submissions({ a, className = '' }) {
  const share = a.class_size ? a.submitted / a.class_size : 0
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="text-sm tabular-nums text-slate-700"><b className="font-semibold text-slate-900">{a.submitted}</b> of {a.class_size} submitted</p>
      <Meter value={share} color={share >= 1 ? TONE.green.bar : TONE.brand.bar} label={`${a.submitted} of ${a.class_size} submitted`} className="mt-1.5 h-1.5" />
    </div>
  )
}

function Avg({ a }) {
  if (a.avg_pct === null || a.avg_pct === undefined) return <span className="text-slate-400">–</span>
  return <span className={`font-semibold tabular-nums ${TONE[accuracyTone(a.avg_pct / 100)].text}`}>{pctInt(a.avg_pct)}</span>
}

/** Table on md+ screens, stacked cards on phones. `showClass` adds the class column. */
export default function AssignmentList({ items, showClass = true }) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
        <table className="w-full table-fixed text-left text-sm">
          <caption className="sr-only">Assignments</caption>
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="px-5 py-3">Assignment</th>
              {showClass && <th scope="col" className="w-20 px-3 py-3">Class</th>}
              <th scope="col" className="w-36 px-3 py-3">Due</th>
              <th scope="col" className="w-40 px-3 py-3">Submitted</th>
              <th scope="col" className="w-16 px-3 py-3 text-right">Avg</th>
              <th scope="col" className="w-12 px-3 py-3"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="px-5 py-3.5">
                  <Link to={`/teacher/assignments/${a.id}`} className="block truncate font-semibold text-slate-900 hover:text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" title={a.title}>{a.title}</Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="truncate text-xs text-slate-500" title={`${a.subject} · ${a.chapter}`}>{a.subject} · {a.chapter}</span>
                    <AssignmentBadges a={a} />
                  </div>
                </td>
                {showClass && <td className="px-3 py-3.5"><span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{a.class_name}</span></td>}
                <td className="px-3 py-3.5"><DueLabel a={a} /></td>
                <td className="px-3 py-3.5"><Submissions a={a} /></td>
                <td className="px-3 py-3.5 text-right"><Avg a={a} /></td>
                <td className="px-3 py-3.5 text-right">
                  <Link to={`/teacher/assignments/${a.id}`} aria-label={`Open ${a.title}`}
                    className="inline-flex rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                    <Icon name="chevron" className="h-4 w-4" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {items.map((a) => (
          <li key={a.id}>
            <Link to={`/teacher/assignments/${a.id}`}
              className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-brand-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 font-semibold text-slate-900">{a.title}</p>
                {showClass && <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{a.class_name}</span>}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{a.subject} · {a.chapter}</p>
              <div className="mt-2"><AssignmentBadges a={a} /></div>
              <div className="mt-3 flex items-end justify-between gap-4">
                <Submissions a={a} className="flex-1" />
                <span className="text-sm">Avg <Avg a={a} /></span>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs"><Icon name="clock" className="h-3.5 w-3.5 text-slate-400" /><DueLabel a={a} /></p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
