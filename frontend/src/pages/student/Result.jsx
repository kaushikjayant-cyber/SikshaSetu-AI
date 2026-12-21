import { Link, useParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox } from '../../components/Status'
import { btnPrimary, btnSecondary, Icon } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { BackLink, MasteryRing, PageBody, Panel, Skeleton } from '../../components/student/kit'
import { dateTime, shortDate } from '../../components/student/theme'
import { usePractice } from '../../components/student/usePractice'

// One quiz is only a snapshot, so topic bars use plain colour bands rather than the gap-detection labels.
const barColor = (r) => (r >= 0.75 ? '#059669' : r >= 0.5 ? '#d97706' : '#dc2626')

function AnswerReview({ x, n, hidden }) {
  const status = x.is_correct ? 'Correct' : x.selected_index === null ? 'Not answered' : 'Incorrect'
  const showCorrect = !hidden && x.correct_index !== null && x.correct_index !== undefined
  return (
    <article className={`rounded-2xl border bg-white p-5 shadow-sm ${x.is_correct ? 'border-emerald-200' : 'border-red-200'}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-xs font-medium text-slate-500">{x.topic}</p>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${x.is_correct ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
          <span aria-hidden="true">{x.is_correct ? '✓ ' : x.selected_index === null ? '– ' : '✗ '}</span>{status}
        </span>
      </div>
      <p className="mt-1.5 font-semibold text-slate-900">{n + 1}. {x.stem}</p>
      <ul className="mt-3 space-y-1.5 text-sm">
        {x.options.map((o, i) => {
          const isCorrect = showCorrect && i === x.correct_index
          const isPicked = i === x.selected_index
          const pickedCls = x.is_correct ? 'bg-emerald-50 font-semibold text-emerald-800' : 'bg-red-50 text-red-800'
          return (
            <li key={i} className={`break-words rounded-lg px-3 py-1.5 ${isCorrect ? 'bg-emerald-50 font-semibold text-emerald-800' : isPicked ? pickedCls : 'text-slate-600'}`}>
              <span aria-hidden="true">{isCorrect || (isPicked && x.is_correct) ? '✓ ' : isPicked ? '✗ ' : '• '}</span>{o}
              {isPicked && ' (your answer)'}{isCorrect && !isPicked && ' (correct answer)'}
            </li>
          )
        })}
      </ul>
      {!hidden && x.explanation && (
        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><span className="font-semibold">Explanation:</span> {x.explanation}</p>
      )}
    </article>
  )
}

export default function Result() {
  const { id } = useParams()
  const { data: r, error, loading } = useApi(`/attempts/${id}`)
  const quiz = useApi(r ? `/quizzes/${r.quiz_id}` : null) // for the title, kind and chapter link
  const practice = usePractice()

  if (loading) return <Layout><div className="mx-auto max-w-3xl space-y-4"><Skeleton className="h-56" /><Skeleton className="h-48" /></div></Layout>
  if (error) return <Layout><ErrorBox message={error} /></Layout>

  const ratio = r.total ? r.score / r.total : 0
  const pct = Math.round(ratio * 100)
  const assigned = quiz.data?.kind === 'assigned'
  const chapterId = quiz.data?.chapter_id
  const wrong = r.results.filter((x) => !x.is_correct).length
  const hidden = !!r.answers_hidden
  const message = pct >= 75 ? 'Excellent work!' : pct >= 50 ? 'Good effort, you are getting there.' : 'Keep going, practice will help.'
  const back = assigned
    ? { to: '/student/assignments', label: 'Assignments' }
    : chapterId ? { to: `/student/chapters/${chapterId}`, label: 'Back to chapter' } : { to: '/student', label: 'Dashboard' }

  return (
    <Layout>
      <PageBody className="mx-auto max-w-3xl">
        <div>
          <BackLink to={back.to}>{back.label}</BackLink>

          <section className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Your score">
            <div className="flex flex-wrap items-center gap-6 bg-gradient-to-br from-brand-50 to-white p-5">
              <MasteryRing value={ratio} size={120} stroke={12} color={barColor(ratio)} label="Score" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-500">{quiz.data?.title || 'Quiz result'}{r.submitted_at ? ` · ${shortDate(r.submitted_at)}` : ''}</p>
                <p className="mt-1 font-display text-4xl font-bold tabular-nums text-slate-900">{r.score}<span className="text-2xl text-slate-400"> / {r.total}</span></p>
                <p className="mt-1 font-semibold text-slate-700">{message}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-slate-100 p-4">
              <Link to={assigned ? '/student/assignments' : '/student/progress'} className={btnPrimary}>{assigned ? 'Back to assignments' : 'See my progress'}</Link>
              {chapterId && wrong > 0 && (
                <Link to={`/student/tutor?chapter=${chapterId}`} className={btnSecondary}><Icon name="chat" className="h-4 w-4" />Ask a doubt</Link>
              )}
              {!assigned && chapterId && <Link to={`/student/chapters/${chapterId}`} className={btnSecondary}>Open chapter</Link>}
            </div>
          </section>
        </div>

        {practice.error && <ErrorBox message={practice.error} />}

        <Panel title="Results by topic" icon="layers">
          <ul className="space-y-4">
            {r.topic_breakdown.map((t) => (
              <li key={t.topic_id}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 font-medium text-slate-900">{t.topic}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums font-semibold">{t.correct}/{t.total}</span>
                    {t.correct < t.total && (
                      <button type="button" onClick={() => practice.practise(t.topic_id)} disabled={!!practice.pendingId} aria-label={`Practise ${t.topic}`}
                        className="rounded-lg border border-brand-600 px-2 py-0.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                        {practice.pendingId === t.topic_id ? 'Preparing…' : 'Practise'}
                      </button>
                    )}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full" style={{ width: `${t.total ? (t.correct / t.total) * 100 : 0}%`, background: barColor(t.total ? t.correct / t.total : 0) }} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <section className="space-y-4" aria-labelledby="review-title">
          <h2 id="review-title" className="text-lg font-semibold text-slate-900">Review your answers</h2>
          {hidden && (
            <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
              <Icon name="clock" className="h-4 w-4 shrink-0 text-brand-600" />
              Correct answers will be shown after {r.answers_visible_from ? dateTime(r.answers_visible_from) : 'the due date'}.
            </p>
          )}
          {r.results.map((x, n) => <AnswerReview key={x.question_id} x={x} n={n} hidden={hidden} />)}
        </section>
      </PageBody>
    </Layout>
  )
}
