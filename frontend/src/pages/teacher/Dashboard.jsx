import { Link } from 'react-router-dom'
import Layout from '../../components/Layout'
import { pct } from '../../components/StatusBadge'
import { ErrorBox, Loading } from '../../components/Status'
import { btnPrimary, btnSecondary, Icon, PageHeader } from '../../components/ui'
import ClassCard from '../../components/teacher/ClassCard'
import TrendChart from '../../components/teacher/TrendChart'
import { EmptyState, KpiCard, Meter, Pill, RulesPanel, SectionCard } from '../../components/teacher/kit'
import { accuracyTone, classColor, fmtDateTime, linkCls, pctInt, TONE } from '../../components/teacher/format'
import { useAuth } from '../../auth/AuthContext'
import { useApi } from '../../hooks/useApi'

// All of the teacher's classes at once (GET /teacher/summary). Every number comes straight from the API.
export default function TeacherDashboard() {
  const { user } = useAuth()
  const { data, error, loading } = useApi('/teacher/summary')
  const colorOf = Object.fromEntries((data?.classes || []).map((c, i) => [c.id, classColor(i)]))

  return (
    <Layout title="Teacher">
      <div className="space-y-6">
        <PageHeader
          title="Overview"
          subtitle={`Welcome, ${user.name}`}
          actions={(
            <>
              <Link to="/teacher/classes" className={btnSecondary}><Icon name="users" className="h-4 w-4" />My classes</Link>
              <Link to="/teacher/assignments?new=1" className={btnPrimary}><Icon name="plus" className="h-4 w-4" />New assignment</Link>
            </>
          )}
        />

        {loading && <Loading />}
        {error && <ErrorBox message={error} />}
        {data && data.classes.length === 0 && <EmptyState icon="users" title="No class is assigned to you yet" />}

        {data && data.classes.length > 0 && (
          <>
            <section aria-label="Key figures" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <KpiCard label="Students" value={data.kpis.students} icon="users" tone="accent" hint={`In ${data.kpis.classes} classes`} />
              <KpiCard label="Avg quiz score" value={pctInt(data.kpis.avg_score_pct)} icon="chart" />
              <KpiCard label="Quiz attempts" value={data.kpis.attempts_30d} icon="quiz" tone="accent" hint="Last 30 days" />
              <KpiCard label="Gap topics" value={data.kpis.gap_topics} icon="alert" tone={data.kpis.gap_topics ? 'red' : 'green'} valueTone={data.kpis.gap_topics ? 'red' : undefined}>
                <Link to="/teacher/gaps" className={`self-start text-sm ${linkCls}`}>View gaps</Link>
              </KpiCard>
            </section>

            <section aria-labelledby="classes-h">
              <h2 id="classes-h" className="mb-4 font-display text-lg font-semibold text-slate-900">Your classes</h2>
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.classes.map((c) => <li key={c.id}><ClassCard c={c} color={colorOf[c.id]} rules={data.rules} /></li>)}
              </ul>
            </section>

            <div className="grid gap-6 lg:grid-cols-12">
              <SectionCard className="lg:col-span-7" icon="trend" title="Weekly average score">
                <TrendChart series={data.trends.map((t) => ({ key: `c${t.class_id}`, name: t.class_name, color: colorOf[t.class_id], points: t.points }))} />
              </SectionCard>

              <SectionCard className="lg:col-span-5" icon="layers" title="Subject accuracy">
                <SubjectBars subjects={data.subjects} rules={data.rules} />
              </SectionCard>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <NeedsSupportTable data={data} />
              <AssignmentsCard colorOf={colorOf} />
            </div>

            <RulesPanel rules={data.rules} />
          </>
        )}
      </div>
    </Layout>
  )
}

function SubjectBars({ subjects, rules }) {
  if (!subjects.length) return <p className="text-sm text-slate-500">No subject data yet.</p>
  return (
    <ul className="space-y-4">
      {subjects.map((s) => {
        const tone = accuracyTone(s.avg_accuracy, rules)
        return (
          <li key={s.name}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-slate-800">{s.name}</span>
              <span className={`font-semibold tabular-nums ${TONE[tone].text}`}>{pct(s.avg_accuracy)}</span>
            </div>
            <Meter value={s.avg_accuracy} color={TONE[tone].bar} label={`${s.name} average accuracy`} className="mt-1.5 h-2.5" />
          </li>
        )
      })}
      <li className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: TONE.red.bar }} aria-hidden="true" />below {Math.round(rules.needs_support_below * 100)}%</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: TONE.amber.bar }} aria-hidden="true" />developing</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: TONE.green.bar }} aria-hidden="true" />{Math.round(rules.secure_at * 100)}%+</span>
      </li>
    </ul>
  )
}

function NeedsSupportTable({ data }) {
  const rows = data.students_needing_support
  const total = data.classes.reduce((n, c) => n + c.students_needing_support, 0)
  return (
    <SectionCard className="lg:col-span-7" icon="users" title="Students who may need support" bodyClass=""
      subtitle={total > rows.length ? `Top ${rows.length} of ${total}` : undefined}
      action={<Link to="/teacher/gaps" className={linkCls}>View gaps</Link>}>
      {rows.length === 0
        ? <div className="p-5"><EmptyState title="No student is flagged right now" /></div>
        : (
          // A list rather than a table, so the name, class and topics never squeeze into narrow columns.
          <ul className="divide-y divide-slate-100" aria-label="Students who may need support, across classes">
            {rows.map((s) => {
              const shown = s.topics.slice(0, 2)
              const more = s.topics.length - shown.length
              return (
                <li key={`${s.class_id}-${s.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium text-slate-900">{s.name}</span>
                      <Link to={`/teacher/classes/${s.class_id}`} aria-label={`Class ${s.class_name}`}
                        className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">{s.class_name}</Link>
                    </div>
                    <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Weak topics">
                      {shown.map((t) => <li key={t} className="rounded-md bg-red-50 px-2 py-0.5 text-xs text-red-800">{t}</li>)}
                      {more > 0 && <li className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600" title={s.topics.slice(2).join(', ')}>+{more} more</li>}
                    </ul>
                  </div>
                  <Link to={`/teacher/classes/${s.class_id}/students/${s.id}`} className={`shrink-0 whitespace-nowrap text-sm ${linkCls}`} aria-label={`View ${s.name}`}>View</Link>
                </li>
              )
            })}
          </ul>
        )}
    </SectionCard>
  )
}

function AssignmentsCard({ colorOf }) {
  const { data, error, loading } = useApi('/teacher/assignments')
  const latest = (data || []).slice(0, 4)
  return (
    <SectionCard className="lg:col-span-5" icon="calendar" title="Assignments" bodyClass="px-5 py-2"
      action={<Link to="/teacher/assignments" className={linkCls}>View all</Link>}>
      {loading && <Loading />}
      {error && <div className="py-3"><ErrorBox message={error} /></div>}
      {data && latest.length === 0 && (
        <p className="py-4 text-sm text-slate-500">No assignments yet. <Link to="/teacher/assignments?new=1" className={linkCls}>Create one</Link></p>
      )}
      {latest.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {latest.map((a) => (
            <li key={a.id} className="py-3">
              <div className="flex items-start justify-between gap-3">
                <Link to={`/teacher/assignments/${a.id}`} className="min-w-0 truncate font-medium text-slate-900 hover:text-brand-700 hover:underline" title={a.title}>{a.title}</Link>
                {a.overdue ? <Pill icon="■">Closed</Pill> : <span className="shrink-0 text-xs text-slate-500">{a.due_at ? `Due ${fmtDateTime(a.due_at)}` : 'No due date'}</span>}
              </div>
              <div className="mt-2 flex items-center gap-3 text-xs text-slate-600">
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-slate-700">
                  <span className="h-2 w-2 rounded-full" style={{ background: colorOf[a.class_id] }} aria-hidden="true" />{a.class_name}
                </span>
                <Meter value={a.class_size ? a.submitted / a.class_size : 0} color={TONE.brand.bar} label={`${a.submitted} of ${a.class_size} submitted`} className="h-1.5" />
                <span className="shrink-0 tabular-nums">{a.submitted}/{a.class_size}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}
