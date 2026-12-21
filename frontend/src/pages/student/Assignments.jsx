import { Link } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox } from '../../components/Status'
import { btnPrimary, btnSecondary, Icon, PageHeader } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { AssignmentPills, PageBody, Skeleton, SubjectIcon } from '../../components/student/kit'
import { dueInfo, isOpen } from '../../components/student/theme'

function AssignmentRow({ a }) {
  const done = a.status === 'submitted'
  const due = dueInfo(a)
  const missed = due.tone === 'missed'
  const dueCls = missed ? 'font-semibold text-danger' : due.tone === 'soon' ? 'font-semibold text-warning' : ''
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
      <span className="hidden sm:block"><SubjectIcon name={a.subject} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 text-base font-semibold text-slate-900">{a.title}</h3>
          <AssignmentPills due={due} compulsory={a.compulsory} />
        </div>
        <p className="mt-1 text-sm text-slate-600">{a.subject} · {a.chapter}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
          {a.teacher && <><span>{a.teacher}</span><span aria-hidden="true">·</span></>}
          <span className="tabular-nums">{a.question_count} question{a.question_count === 1 ? '' : 's'}</span>
          <span aria-hidden="true">·</span>
          <span className={dueCls}>{due.label}</span>
        </p>
        {a.instructions && <p className="mt-2 truncate text-sm text-slate-700" title={a.instructions}>{a.instructions}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
        {done ? (
          <>
            {a.score !== null && a.total ? (
              <span className="font-display text-lg font-bold tabular-nums text-slate-900">{a.score}/{a.total}</span>
            ) : null}
            {a.attempt_id && <Link to={`/student/attempts/${a.attempt_id}`} className={btnSecondary}>View result</Link>}
          </>
        ) : missed ? (
          <span className="text-sm font-medium text-slate-500">Not submitted</span>
        ) : (
          <Link to={`/student/quizzes/${a.quiz_id}`} className={btnPrimary}>Start <Icon name="arrow" className="h-4 w-4" /></Link>
        )}
      </div>
    </li>
  )
}

function Section({ id, title, count, items, empty }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-4 flex items-center gap-2 text-lg font-semibold text-slate-900">
        {title}<span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-600">{count}</span>
      </h2>
      {items.length === 0
        ? <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-4 text-sm text-slate-500">{empty}</p>
        : <ul className="space-y-4">{items.map((a) => <AssignmentRow key={a.id} a={a} />)}</ul>}
    </section>
  )
}

export default function StudentAssignments() {
  const { data, error, loading } = useApi('/me/assignments')
  const list = data || []
  // Server order is open work first, soonest due first; keep that, but put compulsory ones on top.
  const todo = list.filter((a) => isOpen(a)).sort((a, b) => Number(b.compulsory) - Number(a.compulsory))
  const done = list.filter((a) => a.status === 'submitted')
  const missed = list.filter((a) => !isOpen(a) && a.status !== 'submitted')

  return (
    <Layout>
      <PageBody>
        <PageHeader title="Assignments" subtitle="Quizzes set by your teachers." />
        {error && <ErrorBox message={error} />}
        {loading && <div className="space-y-4"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}
        {data && (
          <>
            <Section id="todo" title="To do" count={todo.length} items={todo} empty="No assignments to do." />
            <Section id="completed" title="Completed" count={done.length} items={done} empty="No completed assignments yet." />
            {missed.length > 0 && <Section id="missed" title="Missed" count={missed.length} items={missed} />}
          </>
        )}
      </PageBody>
    </Layout>
  )
}
