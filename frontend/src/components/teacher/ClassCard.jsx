import { Link } from 'react-router-dom'
import { pct } from '../StatusBadge'
import { Icon } from '../ui'
import { Meter, Pill } from './kit'
import { accuracyTone, pctInt, TONE } from './format'

// One class at a glance (data = a class card from GET /teacher/summary). `color` matches the class's trend line.
export default function ClassCard({ c, color, rules }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="h-1.5" style={{ background: color }} aria-hidden="true" />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <header className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display text-lg font-bold text-white shadow-sm" style={{ background: color }} aria-hidden="true">
              {c.name}
            </span>
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900">Class {c.name}</h3>
              <p className="text-sm text-slate-600">Grade {c.grade} · {c.students} students</p>
            </div>
          </div>
          {c.gap_topics.length > 0
            ? <Pill tone="red" icon="▲">{c.gap_topics.length} gap{c.gap_topics.length > 1 ? 's' : ''}</Pill>
            : <Pill tone="green" icon="✓">No class gaps</Pill>}
        </header>

        <dl className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Avg score</dt>
            <dd className="font-display text-xl font-bold tabular-nums text-slate-900">{pctInt(c.avg_score_pct)}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500" title="Last 30 days">Attempts</dt>
            <dd className="font-display text-xl font-bold tabular-nums text-slate-900">{c.attempts_30d}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500" title="Students with quiz data">Active</dt>
            <dd className="font-display text-xl font-bold tabular-nums text-slate-900">{c.active_students}/{c.students}</dd>
          </div>
        </dl>

        {c.subjects.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Subject accuracy</p>
            <ul className="mt-2 space-y-2">
              {c.subjects.map((s) => {
                const tone = accuracyTone(s.avg_accuracy, rules)
                return (
                  <li key={s.id}>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-700">{s.name}</span>
                      <span className={`font-semibold tabular-nums ${TONE[tone].text}`}>{pct(s.avg_accuracy)}</span>
                    </div>
                    <Meter value={s.avg_accuracy} color={TONE[tone].bar} label={`${s.name} average accuracy`} className="mt-1 h-1.5" />
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {c.gap_topics.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Gap topics</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {c.gap_topics.map((t) => <li key={t} className="rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-800 ring-1 ring-inset ring-red-200">{t}</li>)}
            </ul>
          </div>
        )}

        <p className="mt-auto flex items-center gap-2 text-sm text-slate-700">
          <Icon name="users" className="h-4 w-4 text-amber-700" />
          <span><b className="tabular-nums">{c.students_needing_support}</b> student{c.students_needing_support === 1 ? '' : 's'} may need support</span>
        </p>

        <div>
          <Link to={`/teacher/classes/${c.id}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
            Open class {c.name}<Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  )
}
