import { Link, useParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import StatusBadge, { pct, STATUS } from '../../components/StatusBadge'
import { ErrorBox, Loading } from '../../components/Status'
import { useApi } from '../../hooks/useApi'
import { Icon } from '../../components/ui'
import { EmptyState, Meter, RulesPanel, SectionCard } from '../../components/teacher/kit'
import { accuracyTone, STATUS_ORDER, TONE } from '../../components/teacher/format'

// Evidence behind every label for one student. The teacher decides what to do with it.
export default function StudentDetail() {
  const { classId, studentId } = useParams()
  const { data, error, loading } = useApi(`/teacher/classes/${classId}/students/${studentId}`)
  const classes = useApi('/teacher/classes')
  const cls = classes.data?.find((c) => String(c.id) === classId)

  const counts = Object.fromEntries(STATUS_ORDER.map((k) => [k, 0]))
  for (const t of data?.topics || []) if (t.responses || t.status !== 'insufficient') counts[t.status] = (counts[t.status] || 0) + 1
  const scored = (data?.attempts || []).filter((a) => a.total > 0)
  const avg = scored.length ? Math.round((100 * scored.reduce((n, a) => n + a.score, 0)) / scored.reduce((n, a) => n + a.total, 0)) : null

  // Group topics by subject → chapter, keeping the API order.
  const groups = []
  for (const t of data?.topics || []) {
    let s = groups.find((g) => g.subject === t.subject)
    if (!s) groups.push(s = { subject: t.subject, chapters: [] })
    let c = s.chapters.find((x) => x.id === t.chapter_id)
    if (!c) s.chapters.push(c = { id: t.chapter_id, number: t.chapter_number, title: t.chapter, topics: [] })
    c.topics.push(t)
  }

  return (
    <Layout title="Teacher">
      <Link to={`/teacher/classes/${classId}?tab=students`} className="inline-flex items-center gap-1 rounded text-sm font-semibold text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
        <Icon name="chevronLeft" className="h-4 w-4" />{cls ? `Class ${cls.name}` : 'Class'} students
      </Link>
      {loading && <Loading />}
      {error && <div className="mt-4"><ErrorBox message={error} /></div>}
      {data && (
        <div className="mt-4 space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex min-w-0 items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-100 font-display text-xl font-bold text-brand-700" aria-hidden="true">
                {data.student.name.replace(/\(.*?\)/g, '').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold text-slate-900 md:text-3xl">{data.student.name}</h1>
                {cls && <p className="text-sm text-slate-600">Class {cls.name} · Grade {cls.grade}</p>}
              </div>
            </div>
            <dl className="flex flex-wrap gap-2">
              <div className="rounded-xl bg-slate-50 px-4 py-2 text-center">
                <dt className="text-xs text-slate-500">Quizzes taken</dt>
                <dd className="font-display text-xl font-bold tabular-nums text-slate-900">{data.attempts.length}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 px-4 py-2 text-center">
                <dt className="text-xs text-slate-500">Overall score</dt>
                <dd className="font-display text-xl font-bold tabular-nums text-slate-900">{avg === null ? '–' : `${avg}%`}</dd>
              </div>
            </dl>
          </header>

          <section aria-label="Topic status counts" className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {STATUS_ORDER.map((k) => (
              <div key={k} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <span className="h-10 w-1.5 rounded-full" style={{ background: STATUS[k].color }} aria-hidden="true" />
                <div>
                  <p className="font-display text-2xl font-bold tabular-nums text-slate-900">{counts[k]}</p>
                  <p className="text-xs text-slate-600">{STATUS[k].label}</p>
                </div>
              </div>
            ))}
          </section>

          {groups.length === 0 && <EmptyState icon="quiz" title="No topic evidence yet" />}

          {groups.map((g) => (
            <SectionCard key={g.subject} icon={/sci/i.test(g.subject) ? 'flask' : /math/i.test(g.subject) ? 'calculator' : 'book'} title={g.subject} bodyClass="divide-y divide-slate-100">
              {g.chapters.filter((c) => c.topics.some((t) => t.responses)).map((c) => (
                <div key={c.id} className="px-5 py-4">
                  <h3 className="text-sm font-bold text-slate-800">Ch. {c.number} · {c.title}</h3>
                  <ul className="mt-3 grid gap-3 lg:grid-cols-2">
                    {c.topics.map((t) => <TopicEvidence key={t.id} t={t} rules={data.rules} />)}
                  </ul>
                </div>
              ))}
              {g.chapters.some((c) => !c.topics.some((t) => t.responses)) && (
                <p className="px-5 py-3 text-xs text-slate-500">
                  <span className="font-semibold text-slate-600">Not attempted yet:</span>{' '}
                  {g.chapters.filter((c) => !c.topics.some((t) => t.responses)).map((c) => `Ch ${c.number}`).join(', ')}
                </p>
              )}
            </SectionCard>
          ))}

          <SectionCard icon="history" title="Attempt history" bodyClass="px-5 py-2">
            {data.attempts.length === 0 ? <p className="py-4 text-sm text-slate-500">No attempts yet.</p> : (
              <ul className="divide-y divide-slate-100">
                {data.attempts.map((a) => {
                  const p = a.total ? a.score / a.total : null
                  const tone = accuracyTone(p, data.rules)
                  return (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900" title={a.quiz}>{a.quiz}</p>
                        <p className="text-xs text-slate-500">{a.date}</p>
                      </div>
                      <span className={`shrink-0 rounded-lg px-2.5 py-1 font-bold tabular-nums ${TONE[tone].soft} ${TONE[tone].text}`}>{a.score}/{a.total}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </SectionCard>

          <RulesPanel rules={data.rules} />
        </div>
      )}
    </Layout>
  )
}

function TopicEvidence({ t, rules }) {
  const tone = accuracyTone(t.responses ? t.accuracy : null, rules)
  return (
    <li className="rounded-xl border border-slate-200 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 font-medium text-slate-900">{t.name}</p>
        <StatusBadge status={t.status} />
      </div>
      {t.responses === 0 ? <p className="mt-2 text-sm text-slate-500">No answers yet.</p> : (
        <>
          <div className="mt-2 flex items-center gap-3">
            <Meter value={t.accuracy} color={TONE[tone].bar} label={`${t.name} accuracy`} className="h-2" />
            <span className={`shrink-0 text-sm font-semibold tabular-nums ${TONE[tone].text}`}>{pct(t.accuracy)}</span>
          </div>
          <p className="mt-1 text-xs text-slate-600">{t.correct}/{t.responses} correct across {t.attempts} quiz{t.attempts === 1 ? '' : 'zes'}</p>
        </>
      )}
      {t.status === 'insufficient' && t.responses > 0 && (
        <p className="mt-1 text-xs text-slate-500">Needs {t.needed_responses} answers from {t.needed_attempts} quizzes</p>
      )}
      {t.recent_missed.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer rounded text-xs font-semibold text-slate-700 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">Recently missed ({t.recent_missed.length})</summary>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-700">
            {t.recent_missed.map((m, i) => <li key={i}>{m.question} <span className="text-xs text-slate-500">({m.date})</span></li>)}
          </ul>
        </details>
      )}
    </li>
  )
}
