import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox } from '../../components/Status'
import { btnPrimary, btnSecondary, Icon } from '../../components/ui'
import { api } from '../../api/client'
import { useApi } from '../../hooks/useApi'
import { AssignmentPills, BackLink, Skeleton } from '../../components/student/kit'
import { dueInfo } from '../../components/student/theme'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

// "Assignment · Compulsory · Due 22 Dec, 5:00 pm" strip plus the teacher's instructions (one line).
function AssignmentStrip({ assignment, submitted }) {
  const due = dueInfo({ due_at: assignment.due_at, status: submitted ? 'submitted' : 'pending' })
  return (
    <div className="rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3">
      <p className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
        <span className="font-semibold text-brand-700">Assignment</span>
        <AssignmentPills due={due} compulsory={assignment.compulsory} />
        <span className={due.tone === 'missed' ? 'font-semibold text-danger' : ''}>{due.label}</span>
      </p>
      {assignment.instructions && (
        <p className="mt-1 truncate text-sm text-slate-600" title={assignment.instructions}>{assignment.instructions}</p>
      )}
    </div>
  )
}

// Answers in progress survive a refresh or a wrong click away (kept for this browser tab only).
// Each sitting has its own paper (new numbers, option order), so a draft only counts for the paper it was made on.
const draftKey = (id) => `ss_quiz_draft_${id}`
const draftStore = {
  get(id) {
    try { return JSON.parse(sessionStorage.getItem(draftKey(id))) || {} } catch { return {} }
  },
  set: (id, paper, answers) => sessionStorage.setItem(draftKey(id), JSON.stringify({ paper, answers })),
  clear: (id) => sessionStorage.removeItem(draftKey(id)),
}

export default function Quiz() {
  const { id } = useParams()
  return <QuizRun key={id} id={id} />
}

function QuizRun({ id }) {
  const navigate = useNavigate()
  const { data: quiz, error, loading } = useApi(`/quizzes/${id}`)
  const [index, setIndex] = useState(0)
  const [draft, setDraft] = useState(() => draftStore.get(id)) // { paper, answers: question_id -> option index }
  const answers = (quiz && draft.paper === quiz.paper_id && draft.answers) || {}
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [alreadyDone, setAlreadyDone] = useState(false)
  const [closedNow, setClosedNow] = useState(false) // the due date passed while the student was answering

  function setAnswers(next) {
    setDraft({ paper: quiz.paper_id, answers: next })
    draftStore.set(id, quiz.paper_id, next)
  }

  async function submit() {
    if (submitting) return
    setSubmitting(true)
    setSubmitError('')
    try {
      // Only send answers for questions that are in this quiz (a stale draft may hold others).
      const payload = quiz.questions.map((q) => ({ question_id: q.id, selected_index: answers[q.id] ?? null }))
      const result = await api(`/quizzes/${id}/attempts`, { method: 'POST', body: { answers: payload } })
      draftStore.clear(id)
      navigate(`/student/attempts/${result.attempt_id}`, { replace: true })
    } catch (e) {
      if (e.status === 409) { draftStore.clear(id); setAlreadyDone(true) }
      else if (e.status === 403 && quiz.kind === 'assigned') { draftStore.clear(id); setClosedNow(true) }
      else setSubmitError(e.message)
      setSubmitting(false)
      setConfirming(false)
    }
  }

  if (loading) return <Layout><div className="mx-auto max-w-2xl space-y-4"><Skeleton className="h-16" /><Skeleton className="h-80" /></div></Layout>
  if (error) return <Layout><ErrorBox message={error} /></Layout>

  const assigned = quiz.kind === 'assigned' && quiz.assignment
  const back = assigned
    ? { to: '/student/assignments', label: 'Assignments' }
    : { to: `/student/chapters/${quiz.chapter_id}`, label: 'Back to chapter' }
  const total = quiz.questions.length
  const submittedId = quiz.assignment?.submitted_attempt_id
  const closed = assigned && !submittedId && (quiz.assignment.closed || closedNow)

  const header = (
    <>
      <BackLink to={back.to}>{back.label}</BackLink>
      <div className="mt-3 flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><Icon name="quiz" className="h-6 w-6" /></span>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-900 md:text-2xl">{quiz.title}</h1>
          <p className="text-sm text-slate-500 tabular-nums">{total} question{total === 1 ? '' : 's'}</p>
        </div>
      </div>
      {assigned && <div className="mt-4"><AssignmentStrip assignment={quiz.assignment} submitted={!!submittedId || alreadyDone} /></div>}
    </>
  )

  if (closed) {
    return (
      <Layout>
        <div className="mx-auto max-w-2xl">
          {header}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-white p-5 shadow-sm" role="status">
            <p className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <Icon name="alert" className="h-5 w-5 shrink-0 text-danger" />The due date has passed, so this assignment can no longer be submitted.
            </p>
            <Link to="/student/assignments" className={btnSecondary}>Go to assignments</Link>
          </div>
        </div>
      </Layout>
    )
  }

  if ((assigned && submittedId) || alreadyDone) {
    return (
      <Layout>
        <div className="mx-auto max-w-2xl">
          {header}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" role="status">
            <p className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <Icon name="check" className="h-5 w-5 shrink-0 text-success" />You have already submitted this assignment.
            </p>
            {submittedId
              ? <Link to={`/student/attempts/${submittedId}`} className={btnPrimary}>View result</Link>
              : <Link to="/student/assignments" className={btnPrimary}>Go to assignments</Link>}
          </div>
        </div>
      </Layout>
    )
  }

  if (total === 0) {
    return (
      <Layout>
        <div className="mx-auto max-w-2xl">
          {header}
          <p className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-sm">This quiz has no questions yet.</p>
        </div>
      </Layout>
    )
  }

  const q = quiz.questions[index]
  const answered = quiz.questions.filter((qq) => answers[qq.id] !== undefined).length
  const unanswered = total - answered
  const isLast = index === total - 1
  const firstUnanswered = quiz.questions.findIndex((qq) => answers[qq.id] === undefined)
  // An assignment can be submitted once, so ask before sending it with blanks.
  const needsConfirm = assigned && unanswered > 0

  function go(i) {
    setConfirming(false)
    setIndex(i)
  }

  function onSubmitClick() {
    if (needsConfirm && !confirming) setConfirming(true)
    else submit()
  }

  return (
    <Layout>
      <div className="mx-auto max-w-2xl">
        {header}

        <div className="mt-6 flex justify-between gap-3 text-sm text-slate-600">
          <span className="font-semibold text-slate-900">Question {index + 1} of {total}</span>
          <span className="tabular-nums">{answered} of {total} answered</span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Quiz progress" aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1}>
          <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-500 transition-all duration-200" style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>

        <nav aria-label="Jump to question" className="mt-4 flex flex-wrap gap-1.5">
          {quiz.questions.map((qq, i) => {
            const done = answers[qq.id] !== undefined
            const current = i === index
            return (
              <button key={qq.id} type="button" onClick={() => go(i)} aria-current={current ? 'step' : undefined}
                aria-label={`Question ${i + 1}${done ? ', answered' : ''}`}
                className={`h-8 w-8 rounded-lg text-xs font-semibold tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${current ? 'bg-brand-600 text-white' : done ? 'bg-brand-100 text-brand-700' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'}`}>
                {i + 1}
              </button>
            )
          })}
        </nav>

        <fieldset className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <legend className="sr-only">Question {index + 1}</legend>
          <p className="text-lg font-semibold leading-relaxed text-slate-900">{q.stem}</p>
          <div className="mt-5 space-y-2.5">
            {q.options.map((opt, i) => {
              const picked = answers[q.id] === i
              return (
                <label key={i}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition-colors focus-within:ring-2 focus-within:ring-brand-500 ${picked ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-brand-100 hover:bg-slate-50'}`}>
                  <input type="radio" name={`q-${q.id}`} checked={picked} onChange={() => setAnswers({ ...answers, [q.id]: i })} className="sr-only" />
                  <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${picked ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{LETTERS[i]}</span>
                  <span className="min-w-0 break-words text-slate-800">{opt}</span>
                  {picked && <Icon name="check" className="ml-auto h-5 w-5 shrink-0 text-brand-600" />}
                </label>
              )
            })}
          </div>
        </fieldset>

        {submitError && <div className="mt-4"><ErrorBox message={submitError} /></div>}

        {confirming && needsConfirm && (
          <div role="alertdialog" aria-labelledby="confirm-h" className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p id="confirm-h" className="text-sm font-semibold text-amber-900">
              {unanswered} question{unanswered === 1 ? ' is' : 's are'} not answered. You can submit this assignment only once.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => go(Math.max(0, firstUnanswered))} className={btnSecondary}>
                Go to question {firstUnanswered + 1}
              </button>
              <button type="button" onClick={submit} disabled={submitting} className={btnPrimary}>
                {submitting ? 'Submitting…' : 'Submit anyway'}
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button type="button" onClick={() => go(index - 1)} disabled={index === 0} className={btnSecondary}>Previous</button>
          {isLast ? (
            <button type="button" onClick={onSubmitClick} disabled={submitting || (confirming && needsConfirm)} className={btnPrimary}>
              {submitting ? 'Submitting…' : unanswered > 0 ? `Submit (${unanswered} unanswered)` : assigned ? 'Submit assignment' : 'Submit quiz'}
            </button>
          ) : (
            <button type="button" onClick={() => go(index + 1)} className={btnPrimary}>Next <Icon name="arrow" className="h-4 w-4" /></button>
          )}
        </div>
      </div>
    </Layout>
  )
}
