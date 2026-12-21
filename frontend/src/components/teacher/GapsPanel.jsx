import { useState } from 'react'
import { Link } from 'react-router-dom'
import Interventions, { InterventionBox } from '../Interventions'
import { pct, STATUS } from '../StatusBadge'
import { Icon } from '../ui'
import { EmptyState, Pill, RulesPanel, StatusLegend, StatusStack } from './kit'
import { accuracyTone, linkCls, selectCls, studentStatus, TONE } from './format'

// Learning-gaps view for one class (data = GET /teacher/classes/{id}/overview).
// Class-wide gaps first, then other topics that need attention, then students grouped by learning needs.
export default function GapsPanel({ ov, onChange }) {
  const [subjectId, setSubjectId] = useState('')
  const classId = ov.class.id
  const inSubject = (t) => !subjectId || String(t.subject_id) === subjectId
  const secureAt = ov.rules?.secure_at ?? 0.75

  const topics = ov.topics.filter(inSubject)
  const evidenced = topics.filter((t) => t.evidenced > 0)
  const attention = evidenced
    .filter((t) => t.class_gap || t.needs_support > 0 || (t.avg_accuracy ?? 1) < secureAt)
    .sort((a, b) => Number(b.class_gap) - Number(a.class_gap) || b.needs_support_share - a.needs_support_share || (a.avg_accuracy ?? 0) - (b.avg_accuracy ?? 0))
  const onTrack = evidenced.filter((t) => !attention.includes(t))
  const noEvidence = topics.filter((t) => t.evidenced === 0)
  const ivByTopic = Object.fromEntries(ov.interventions.map((iv) => [iv.topic_id, iv]))
  const leftoverIvs = ov.interventions.filter((iv) => !attention.some((t) => t.id === iv.topic_id) && (!subjectId || ov.topics.find((t) => t.id === iv.topic_id && inSubject(t))))
  const gapCount = attention.filter((t) => t.class_gap).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex flex-wrap gap-2 text-sm" aria-live="polite">
          <Pill tone="red" icon="▲">{gapCount} class-wide gap{gapCount === 1 ? '' : 's'}</Pill>
          <Pill tone="amber" icon="●">{attention.length - gapCount} to watch</Pill>
          <Pill tone="green" icon="✓">{onTrack.length} on track</Pill>
          {noEvidence.length > 0 && <Pill icon="–">{noEvidence.length} not enough evidence</Pill>}
        </p>
        {ov.subjects.length > 1 && (
          <label className="flex items-center gap-2 text-sm">
            <span className="font-medium text-slate-700">Subject</span>
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={selectCls}>
              <option value="">All subjects</option>
              {ov.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
      </div>

      {attention.length === 0
        ? <EmptyState title="No topic needs attention right now" />
        : (
          <ul className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            {attention.map((t) => (
              <li key={t.id}><TopicCard t={t} ov={ov} iv={ivByTopic[t.id]} onChange={onChange} /></li>
            ))}
          </ul>
        )}

      {(onTrack.length > 0 || noEvidence.length > 0) && (
        <details className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <summary className="cursor-pointer rounded text-sm font-semibold text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            Other topics ({onTrack.length} on track{noEvidence.length ? `, ${noEvidence.length} without enough evidence` : ''})
          </summary>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {[...onTrack, ...noEvidence].map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-slate-800">{t.name} <span className="text-xs text-slate-500">· {t.chapter}</span></span>
                {t.evidenced === 0
                  ? <Pill icon="–">Not enough evidence</Pill>
                  : <span className="flex items-center gap-2"><span className="font-semibold tabular-nums text-green-700">{pct(t.avg_accuracy)}</span><Pill tone="green" icon="✓">On track</Pill></span>}
              </li>
            ))}
          </ul>
        </details>
      )}

      {leftoverIvs.length > 0 && <Interventions items={leftoverIvs} classId={classId} onChange={onChange} title="Other interventions" />}

      <StudentGroups ov={ov} subjectId={subjectId} />

      <RulesPanel rules={ov.rules} />
    </div>
  )
}

function TopicCard({ t, ov, iv, onChange }) {
  const [open, setOpen] = useState(false)
  const accTone = accuracyTone(t.avg_accuracy, ov.rules)
  const share = Math.round(t.needs_support_share * 100)
  const flagged = iv?.students?.length ? iv.students : ov.students.filter((s) => s.needs_support_topics.includes(t.name))
  const below = Math.round((ov.rules?.needs_support_below ?? 0.5) * 100)

  return (
    <article className={`flex h-full flex-col gap-4 rounded-2xl border bg-white p-5 shadow-sm ${t.class_gap ? 'border-red-200' : 'border-slate-200'}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold leading-snug text-slate-900">{t.name}</h3>
          <p className="text-xs text-slate-500">{t.subject} · Ch. {t.chapter_number} {t.chapter}</p>
        </div>
        {t.class_gap
          ? <Pill tone="red" icon="▲">Class-wide gap</Pill>
          : <Pill tone="amber" icon="●">{t.needs_support > 0 ? 'Needs attention' : 'Developing'}</Pill>}
      </header>

      <dl className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
        <div>
          <dt className="text-xs font-medium text-slate-500">Class accuracy</dt>
          <dd className={`font-display text-2xl font-bold tabular-nums ${TONE[accTone].text}`}>{pct(t.avg_accuracy)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">May need support</dt>
          <dd className="font-display text-2xl font-bold tabular-nums text-slate-900">{t.needs_support}<span className="text-base font-medium text-slate-500"> / {t.evidenced}</span></dd>
        </div>
      </dl>

      <div>
        <StatusStack counts={t} />
        <StatusLegend counts={t} className="mt-2" />
      </div>

      <p className="text-xs text-slate-500">{share}% of evidenced students below {below}%</p>

      {iv && <InterventionBox iv={iv} onChange={onChange} />}

      <footer className="mt-auto border-t border-slate-100 pt-3">
        {flagged.length > 0 ? (
          <>
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
              className="inline-flex items-center gap-1 rounded text-sm font-semibold text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
              {open ? 'Hide' : 'Show'} {flagged.length} student{flagged.length === 1 ? '' : 's'} who may need support
              <Icon name="chevron" className={`h-4 w-4 transition-transform ${open ? 'rotate-90' : ''}`} />
            </button>
            {open && (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {flagged.map((s) => (
                  <li key={s.id}><Link to={`/teacher/classes/${ov.class.id}/students/${s.id}`} className="inline-block rounded-md bg-white px-2 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-slate-200 hover:bg-brand-50">{s.name}</Link></li>
                ))}
              </ul>
            )}
          </>
        ) : <p className="text-sm text-slate-500">No student below the line.</p>}
      </footer>
    </article>
  )
}

function StudentGroups({ ov, subjectId }) {
  const groups = { needs_support: [], developing: [], secure: [], insufficient: [] }
  for (const s of ov.students) groups[studentStatus(s, subjectId)].push(s)
  const subjectName = subjectId ? ov.subjects.find((s) => String(s.id) === subjectId)?.name : null
  const cols = [
    ['needs_support', 'Needs attention', 'red'],
    ['developing', 'Developing', 'amber'],
    ['secure', 'On track', 'green'],
  ]
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="groups-h">
      <h2 id="groups-h" className="mb-4 font-display text-base font-semibold text-slate-900">Student groups{subjectName ? ` · ${subjectName}` : ''}</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {cols.map(([k, label, tone]) => <GroupColumn key={k} label={label} tone={tone} list={groups[k]} classId={ov.class.id} icon={STATUS[k].icon} />)}
      </div>
      {groups.insufficient.length > 0 && (
        <p className="mt-3 text-xs text-slate-500">{groups.insufficient.length} without enough evidence yet</p>
      )}
    </section>
  )
}

function GroupColumn({ label, tone, list, classId, icon }) {
  const [all, setAll] = useState(false)
  const shown = all ? list : list.slice(0, 8)
  return (
    <div className={`flex flex-col gap-2 rounded-xl border border-slate-200 p-4 ${TONE[tone].soft}`}>
      <p className={`flex items-center gap-1.5 font-semibold ${TONE[tone].text}`}><span aria-hidden="true">{icon}</span>{label} <span className="tabular-nums">({list.length})</span></p>
      {list.length === 0 ? <p className="text-sm text-slate-500">No students</p> : (
        <ul className="flex flex-wrap gap-1.5">
          {shown.map((s) => (
            <li key={s.id}><Link to={`/teacher/classes/${classId}/students/${s.id}`} className="inline-block rounded-md bg-white px-2 py-1 text-xs font-medium text-slate-800 ring-1 ring-inset ring-slate-200 hover:text-brand-700 hover:ring-brand-200">{s.name}</Link></li>
          ))}
        </ul>
      )}
      {list.length > 8 && (
        <button type="button" onClick={() => setAll((v) => !v)} className={`self-start text-xs ${linkCls}`}>
          {all ? 'Show fewer' : `+${list.length - 8} more`}
        </button>
      )}
    </div>
  )
}
