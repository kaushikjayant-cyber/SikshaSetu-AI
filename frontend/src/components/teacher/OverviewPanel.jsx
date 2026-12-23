import { pct } from '../StatusBadge'
import { Icon } from '../ui'
import TrendChart from './TrendChart'
import { KpiCard, Meter, Pill, RulesPanel, SectionCard, StatusLegend, StatusStack } from './kit'
import { accuracyTone, fmtDate, pctInt, TONE } from './format'

// Overview tab of the class workspace (data = GET /teacher/classes/{id}/overview).
export default function OverviewPanel({ ov, onTab }) {
  const k = ov.kpis
  const flagged = ov.students_needing_support.length
  return (
    <div className="space-y-6">
      <section aria-label="Class key figures" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Students" value={k.students} icon="users" hint={`${k.active_students} with quiz data`} />
        <KpiCard label="Avg quiz score" value={pctInt(k.avg_score_pct)} icon="chart" tone="accent" />
        <KpiCard label="Gap topics" value={k.gap_topics} icon="alert" tone={k.gap_topics ? 'red' : 'green'} valueTone={k.gap_topics ? 'red' : undefined}>
          <button type="button" onClick={() => onTab('gaps')} className="self-start rounded text-sm font-semibold text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">View gaps</button>
        </KpiCard>
        <KpiCard label="May need support" value={flagged} icon="target" tone="amber">
          <button type="button" onClick={() => onTab('students')} className="self-start rounded text-sm font-semibold text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">View students</button>
        </KpiCard>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <SectionCard className="lg:col-span-7" icon="trend" title="Weekly average score">
          <TrendChart series={[{ key: 'avg', name: `Class ${ov.class.name}`, color: '#4338CA', points: ov.trend }]} height={230} />
        </SectionCard>
        <SectionCard className="lg:col-span-5" icon="calendar" title="Recent quizzes" subtitle="Last 30 days" bodyClass="px-5 py-2">
          {ov.recent_quizzes.length === 0 ? <p className="py-4 text-sm text-slate-500">No quizzes in the last 30 days.</p> : (
            <ul className="divide-y divide-slate-100">
              {ov.recent_quizzes.map((q) => (
                <li key={q.quiz_id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900" title={q.title}>{q.title}</p>
                    <p className="text-xs text-slate-600">{q.subject} · {q.students_attempted}/{q.class_size} students · last {fmtDate(q.last_attempt)}</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-brand-50 px-2.5 py-1 text-sm font-bold tabular-nums text-brand-700">Avg {pctInt(q.avg_pct)}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SubjectCards ov={ov} />
      <TopicHeatmap ov={ov} />
      <RulesPanel rules={ov.rules} />
    </div>
  )
}

function SubjectCards({ ov }) {
  return (
    <section aria-labelledby="subjects-h">
      <h2 id="subjects-h" className="mb-4 font-display text-lg font-semibold text-slate-900">Subjects</h2>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ov.subjects.map((s) => {
          const tone = accuracyTone(s.avg_accuracy, ov.rules)
          const students = ov.students.filter((st) => st.subject_status?.[s.id] === 'needs_support').length
          return (
            <li key={s.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon name={/sci/i.test(s.name) ? 'flask' : /math/i.test(s.name) ? 'calculator' : 'book'} /></span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900">{s.name}</h3>
                    <p className="text-xs text-slate-500">{s.topics} topics</p>
                  </div>
                </div>
                {s.gap_topics > 0 ? <Pill tone="red" icon="▲">{s.gap_topics} class gap{s.gap_topics > 1 ? 's' : ''}</Pill> : <Pill tone="green" icon="✓">No class gaps</Pill>}
              </div>
              <div>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-slate-600">Average accuracy</span>
                  <span className={`font-display text-xl font-bold tabular-nums ${TONE[tone].text}`}>{pct(s.avg_accuracy)}</span>
                </div>
                <Meter value={s.avg_accuracy} color={TONE[tone].bar} label={`${s.name} average accuracy`} className="mt-1 h-2" />
              </div>
              <p className="mt-auto text-sm text-slate-700"><b className="tabular-nums">{students}</b> student{students === 1 ? '' : 's'} may need support</p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// A chapter counts once any student has answered a question in it; the rest of the syllabus is one line.
const answered = (c) => c.topics.some((t) => t.answered > 0)

function NotStarted({ chapters }) {
  if (chapters.length === 0) return null
  return (
    <p className="px-5 py-3 text-xs text-slate-500">
      <span className="font-semibold text-slate-600">No answers yet</span> in {chapters.length} chapter{chapters.length === 1 ? '' : 's'}:{' '}
      {chapters.map((c) => `Ch ${c.number}`).join(', ')}
    </p>
  )
}

// Topic status grouped by subject → chapter. Each row: accuracy + a stacked bar of how many students are in each status.
function TopicHeatmap({ ov }) {
  const bySubject = []
  for (const t of ov.topics) {
    let s = bySubject.find((x) => x.id === t.subject_id)
    if (!s) bySubject.push(s = { id: t.subject_id, name: t.subject, chapters: [] })
    let c = s.chapters.find((x) => x.id === t.chapter_id)
    if (!c) s.chapters.push(c = { id: t.chapter_id, number: t.chapter_number, title: t.chapter, topics: [] })
    c.topics.push(t)
  }
  return (
    <SectionCard icon="layers" title="Topic status" bodyClass="p-0"
      action={<StatusLegend />}>
      {bySubject.map((s) => (
        <div key={s.id} className="border-t border-slate-100 first:border-t-0">
          <h3 className="bg-slate-50 px-5 py-2 text-xs font-bold uppercase tracking-wide text-slate-600">{s.name}</h3>
          {s.chapters.filter(answered).map((c) => (
            <div key={c.id} className="px-5 py-3">
              <h4 className="text-sm font-semibold text-slate-800">Ch. {c.number} · {c.title}</h4>
              <table className="mt-2 w-full text-left text-sm">
                <caption className="sr-only">Topic status for {c.title}</caption>
                <thead className="sr-only"><tr><th scope="col">Topic</th><th scope="col">Average accuracy</th><th scope="col">Students by status</th><th scope="col">Class gap</th></tr></thead>
                <tbody>
                  {c.topics.map((t) => {
                    const tone = accuracyTone(t.avg_accuracy, ov.rules)
                    return (
                      <tr key={t.id} className="align-middle">
                        <td className="w-full max-w-0 py-1.5 pr-3 sm:w-2/5">
                          <span className="block truncate text-slate-700" title={t.name}>{t.name}</span>
                          <div className="mt-1 sm:hidden"><StatusStack counts={t} className="h-1.5" /></div>
                        </td>
                        <td className={`whitespace-nowrap py-1.5 pr-3 text-right font-semibold tabular-nums ${TONE[tone].text}`}>{pct(t.avg_accuracy)}</td>
                        <td className="hidden w-2/5 py-1.5 pr-3 sm:table-cell">
                          <div className="flex items-center gap-2">
                            <StatusStack counts={t} />
                            <span className="whitespace-nowrap text-xs tabular-nums text-slate-500" title="needs support / developing / secure">{t.needs_support}·{t.developing}·{t.secure}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap py-1.5 text-right">
                          {t.class_gap ? <Pill tone="red" icon="▲">Gap {Math.round(t.needs_support_share * 100)}%</Pill>
                            : t.evidenced === 0 ? <Pill icon="–">No evidence</Pill> : <span className="sr-only">No class gap</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ))}
          <NotStarted chapters={s.chapters.filter((c) => !answered(c))} />
        </div>
      ))}
    </SectionCard>
  )
}
