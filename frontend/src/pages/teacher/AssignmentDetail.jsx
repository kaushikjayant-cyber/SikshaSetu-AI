import { useId, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import { api } from '../../api/client'
import { ErrorBox, Loading } from '../../components/Status'
import { btnPrimary, btnSecondary, Icon } from '../../components/ui'
import { AssignmentBadges } from '../../components/teacher/AssignmentList'
import Dialog from '../../components/teacher/Dialog'
import { EmptyState, KpiCard, Meter, Pill, SectionCard } from '../../components/teacher/kit'
import { accuracyTone, fmtDateTime, linkCls, pctInt, TONE } from '../../components/teacher/format'
import { useApi } from '../../hooks/useApi'

const STUDENT_STATUS = {
  submitted: ['green', '✓', 'Submitted'],
  pending: ['neutral', '●', 'Pending'],
  overdue: ['red', '!', 'Missed'], // the assignment closed at its due date without a submission
}
const FILTERS = [['', 'All'], ['submitted', 'Submitted'], ['pending', 'Pending'], ['overdue', 'Missed']]

// One assignment: who has submitted, scores, and which questions the class found hard.
export default function AssignmentDetail() {
  const { id } = useParams()
  const { data, error, loading } = useApi(`/teacher/assignments/${id}`)

  return (
    <Layout title="Assignment">
      <Link to="/teacher/assignments" className="inline-flex items-center gap-1 rounded text-sm font-semibold text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
        <Icon name="chevronLeft" className="h-4 w-4" />Assignments
      </Link>
      <div className="mt-4">
        {loading && <Loading />}
        {error && <ErrorBox message={error} />}
        {data && <Detail a={data} />}
      </div>
    </Layout>
  )
}

function Detail({ a }) {
  const [filter, setFilter] = useState('')
  const [confirming, setConfirming] = useState(false)
  const students = a.students || []
  const questions = a.questions || []
  const count = (s) => students.filter((x) => x.status === s).length
  const pending = count('pending')
  const overdue = count('overdue')
  const late = students.filter((x) => x.late).length
  const rows = filter ? students.filter((x) => x.status === filter) : students

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 md:text-[2rem] md:leading-tight">{a.title}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600">
            <Link to={`/teacher/classes/${a.class_id}`} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">Class {a.class_name}</Link>
            <span>{a.subject} · {a.chapter}</span>
            <span className="inline-flex items-center gap-1"><Icon name="clock" className="h-4 w-4 text-slate-400" />{a.due_at ? `${a.overdue ? 'Closed' : 'Due'} ${fmtDateTime(a.due_at)}` : 'No due date'}</span>
            <AssignmentBadges a={a} />
          </p>
          {a.instructions && <p className="mt-2 max-w-2xl text-sm text-slate-700">{a.instructions}</p>}
        </div>
        {a.submitted === 0 && (
          <button type="button" onClick={() => setConfirming(true)} className={`${btnSecondary} text-red-700 hover:border-red-300 hover:bg-red-50`}>Delete</button>
        )}
      </header>

      <section aria-label="Submission figures" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Submitted" value={<>{a.submitted}<span className="text-lg font-semibold text-slate-400"> / {a.class_size}</span></>} icon="check" tone="green" />
        <KpiCard label="Pending" value={pending} icon="clock" tone="neutral" />
        <KpiCard label="Missed" value={overdue} icon="alert" tone={overdue ? 'red' : 'neutral'} valueTone={overdue ? 'red' : undefined} hint={late ? `${late} submitted late` : undefined} />
        <KpiCard label="Average" value={pctInt(a.avg_pct)} icon="chart" tone="brand" />
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-12">
        <SectionCard className="xl:col-span-7" icon="users" title="Students" bodyClass=""
          action={(
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter students">
              {FILTERS.map(([v, label]) => (
                <button key={v || 'all'} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${filter === v ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                  {label}
                </button>
              ))}
            </div>
          )}>
          {rows.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">No students here.</p> : (
            <div className="relative overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Student submissions</caption>
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-2.5">Student</th>
                    <th scope="col" className="px-3 py-2.5">Status</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Score</th>
                    <th scope="col" className="hidden px-3 py-2.5 sm:table-cell">Submitted</th>
                    <th scope="col" className="px-5 py-2.5"><span className="sr-only">Details</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((s) => {
                    const [tone, icon, label] = STUDENT_STATUS[s.status] || STUDENT_STATUS.pending
                    const p = s.total ? s.score / s.total : null
                    return (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-medium text-slate-900">{s.name}</td>
                        <td className="px-3 py-3">
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <Pill tone={tone} icon={icon}>{label}</Pill>
                            {s.late && <span className="text-xs font-semibold text-amber-700">Late</span>}
                          </span>
                        </td>
                        <td className={`whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums ${p === null ? 'text-slate-400' : TONE[accuracyTone(p)].text}`}>
                          {p === null ? '–' : `${s.score}/${s.total}`}
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-3 text-slate-600 sm:table-cell">{s.submitted_at ? fmtDateTime(s.submitted_at) : '–'}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-right">
                          <Link to={`/teacher/classes/${a.class_id}/students/${s.id}`} className={linkCls} aria-label={`View ${s.name}`}>View</Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard className="xl:col-span-5" icon="quiz" title="Questions" subtitle="% correct among submissions" bodyClass="">
          {questions.length === 0 ? <div className="p-5"><EmptyState icon="quiz" title="No questions" /></div> : (
            <ol className="divide-y divide-slate-100">
              {questions.map((q, i) => {
                const v = q.correct_pct === null || q.correct_pct === undefined ? null : q.correct_pct / 100
                const tone = accuracyTone(v)
                return (
                  <li key={q.id} className="px-5 py-3.5">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 w-6 shrink-0 text-xs font-semibold tabular-nums text-slate-400">Q{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-900">{q.stem}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{q.topic}{q.varies && ' · numbers differ for each student'}</p>
                        <div className="mt-2 flex items-center gap-3">
                          <Meter value={v} color={TONE[tone].bar} label={`Question ${i + 1}: ${v === null ? 'no answers' : `${q.correct_pct}% correct`}`} className="h-1.5" />
                          <span className={`w-10 shrink-0 text-right text-sm font-semibold tabular-nums ${v === null ? 'text-slate-400' : TONE[tone].text}`}>{pctInt(q.correct_pct)}</span>
                        </div>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </SectionCard>
      </div>

      <DeleteDialog a={a} open={confirming} onClose={() => setConfirming(false)} />
    </div>
  )
}

function DeleteDialog({ a, open, onClose }) {
  const navigate = useNavigate()
  const labelId = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function remove() {
    setBusy(true)
    setError('')
    try {
      await api(`/teacher/assignments/${a.id}`, { method: 'DELETE' })
      navigate('/teacher/assignments', { replace: true })
    } catch (e) {
      setError(e.status === 409 ? 'A student has already submitted, so this assignment can no longer be deleted.' : e.message)
      setBusy(false)
    }
  }

  const close = () => { if (!busy) { setError(''); onClose() } }
  return (
    <Dialog open={open} onClose={close} title="Delete assignment?" labelId={labelId}>
      <div className="space-y-4 px-5 py-5">
        <p className="text-sm text-slate-700">“{a.title}” will be removed for Class {a.class_name}. This cannot be undone.</p>
        {error && <ErrorBox message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" data-autofocus onClick={close} className={btnSecondary}>Cancel</button>
          <button type="button" onClick={remove} disabled={busy} className={`${btnPrimary} bg-red-600 shadow-red-600/20 hover:bg-red-700 hover:shadow-red-600/25`}>{busy ? 'Deleting…' : 'Delete'}</button>
        </div>
      </div>
    </Dialog>
  )
}
