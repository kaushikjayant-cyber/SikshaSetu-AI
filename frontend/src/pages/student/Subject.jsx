import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import StatusBadge from '../../components/StatusBadge'
import { ErrorBox } from '../../components/Status'
import { Icon } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { BackLink, MasteryRing, PageBody, ProgressBar, Skeleton, StatusCounts, StatusStrip, SubjectIcon } from '../../components/student/kit'
import { subjectTheme, toPct } from '../../components/student/theme'
import { usePractice } from '../../components/student/usePractice'

const WEAK = new Set(['needs_support', 'developing'])

function TopicRow({ t, practice }) {
  const weak = WEAK.has(t.status)
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-900">{t.name}</p>
        <p className="mt-0.5 text-xs text-slate-500">
          {t.responses ? <>{toPct(t.accuracy)}% correct · last {t.responses} answer{t.responses === 1 ? '' : 's'}</> : 'Not attempted yet'}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={t.status} />
        {(weak || t.status === 'insufficient') && (
          <button type="button" onClick={() => practice.practise(t.id)} disabled={!!practice.pendingId}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${weak ? 'bg-brand-600 text-white hover:bg-brand-700' : 'border border-slate-300 text-slate-700 hover:bg-slate-100'}`}
            aria-label={`Practise ${t.name}`}>
            <Icon name="quiz" className="h-3.5 w-3.5" />{practice.pendingId === t.id ? 'Preparing…' : 'Practise'}
          </button>
        )}
      </div>
    </li>
  )
}

function ChapterCard({ c, theme, filter, practice }) {
  const topics = filter === 'attention' ? c.topics.filter((t) => WEAK.has(t.status)) : c.topics
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby={`ch-${c.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Chapter {c.number}{c.board_marks ? <span className="normal-case tracking-normal"> · {c.board_marks} marks</span> : null}
          </p>
          <h2 id={`ch-${c.id}`} className="mt-0.5 font-display text-lg font-bold text-slate-900">{c.title}</h2>
          {c.title_hi && <p lang="hi" className="text-sm text-slate-500">{c.title_hi}</p>}
          <div className="mt-3 grid max-w-md grid-cols-2 gap-4 text-xs">
            <div>
              <div className="mb-1 flex justify-between gap-2 text-slate-600"><span>Practised</span><span className="font-semibold tabular-nums text-slate-900">{toPct(c.coverage) ?? 0}%</span></div>
              <ProgressBar value={c.coverage} barClass="bg-slate-500" label={`${c.title}: topics practised`} />
            </div>
            <div>
              <div className="mb-1 flex justify-between gap-2 text-slate-600"><span>Mastery</span><span className="font-semibold tabular-nums text-slate-900">{toPct(c.mastery) ?? '–'}{c.mastery !== null ? '%' : ''}</span></div>
              <ProgressBar value={c.mastery} barClass={theme.bar} label={`${c.title}: mastery`} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/student/chapters/${c.id}`} aria-label={`Open chapter ${c.number}: ${c.title}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <Icon name="book" className="h-4 w-4" />Open chapter
          </Link>
          {c.has_notes && (
            <Link to={`/student/tutor?chapter=${c.id}`} aria-label={`Ask a doubt about ${c.title}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
              <Icon name="chat" className="h-4 w-4" />Ask a doubt
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="px-5">
          {topics.length === 0
            ? <p className="py-5 text-sm text-emerald-700"><span aria-hidden="true">✓ </span>No topics need attention.</p>
            : <ul className="divide-y divide-slate-100">{topics.map((t) => <TopicRow key={t.id} t={t} practice={practice} />)}</ul>}
        </div>
        <aside className="border-t border-slate-100 bg-slate-50/70 p-5 lg:border-l lg:border-t-0" aria-label="Chapter quiz">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900"><Icon name="quiz" className="h-4 w-4 text-brand-600" />Chapter quiz</p>
          {c.quiz ? (
            <>
              <p className="mt-1 text-xs tabular-nums text-slate-500">{c.quiz.question_count} questions</p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl bg-white p-2 ring-1 ring-slate-200">
                  <dt className="text-[11px] text-slate-500">Best score</dt>
                  <dd className="font-display text-lg font-bold tabular-nums text-slate-900">{c.quiz.best_pct ?? '–'}{c.quiz.best_pct !== null && c.quiz.best_pct !== undefined ? '%' : ''}</dd>
                </div>
                <div className="rounded-xl bg-white p-2 ring-1 ring-slate-200">
                  <dt className="text-[11px] text-slate-500">Attempts</dt>
                  <dd className="font-display text-lg font-bold tabular-nums text-slate-900">{c.quiz.attempts}</dd>
                </div>
              </dl>
              {c.quiz.question_count > 0 && (
                <Link to={`/student/quizzes/${c.quiz.id}`}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                  Take quiz
                </Link>
              )}
            </>
          ) : <p className="mt-1 text-xs text-slate-500">No quiz for this chapter yet.</p>}
        </aside>
      </div>
    </article>
  )
}

// Chapters with nothing in them yet (no quiz, no notes, no practice): one compact list, so the page stays short.
function NotStartedList({ chapters }) {
  return (
    <section aria-labelledby="not-started-title" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-3">
        <h3 id="not-started-title" className="text-sm font-semibold text-slate-900">Rest of the syllabus</h3>
        <p className="mt-0.5 text-xs text-slate-500">No quiz or notes yet. They appear here once your teacher adds them.</p>
      </div>
      <ul className="divide-y divide-slate-100">
        {chapters.map((c) => (
          <li key={c.id}>
            <Link to={`/student/chapters/${c.id}`}
              className="flex items-center gap-3 px-5 py-2.5 text-sm hover:bg-slate-50 focus:outline-none focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500">
              <span className="w-12 shrink-0 text-xs font-semibold tabular-nums text-slate-500">Ch {c.number}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-slate-800">{c.title}</span>
                {c.title_hi && <span lang="hi" className="block truncate text-xs text-slate-500">{c.title_hi}</span>}
              </span>
              <span className="hidden shrink-0 text-xs tabular-nums text-slate-500 sm:inline">{c.topics.length} topic{c.topics.length === 1 ? '' : 's'}</span>
              {c.board_marks ? <span className="w-16 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-700">{c.board_marks} marks</span> : null}
              <Icon name="chevron" className="h-4 w-4 shrink-0 text-slate-400" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

const started = (c) => c.quiz || c.has_notes || c.coverage > 0

export default function Subject() {
  const { id } = useParams()
  const { data, error, loading } = useApi('/me/subjects')
  const [filter, setFilter] = useState('all')
  const practice = usePractice()
  const s = data?.find((x) => x.id === Number(id))
  const theme = subjectTheme(s?.name)
  const attention = s ? s.chapters.flatMap((c) => c.topics).filter((t) => WEAK.has(t.status)).length : 0

  const tab = (key, label, count) => (
    <button type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${filter === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
      {label}<span className={`rounded-full px-1.5 text-xs tabular-nums ${filter === key ? 'bg-brand-50 text-brand-700' : 'bg-slate-200 text-slate-600'}`}>{count}</span>
    </button>
  )

  return (
    <Layout>
      <PageBody>
        <div>
          <BackLink to="/student/subjects">My subjects</BackLink>
          {s && (
            <header className={`mt-3 flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-gradient-to-br ${theme.soft} to-white p-5 shadow-sm`}>
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <SubjectIcon name={s.name} className="h-14 w-14" iconClass="h-7 w-7" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-600">Class {s.grade} · {s.chapters.length} chapter{s.chapters.length === 1 ? '' : 's'} · {s.topics} topics</p>
                  <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{s.name}</h1>
                  {s.board && <p className="text-xs text-slate-500">{s.board} syllabus {s.session}{s.board_total ? ` · ${s.board_total}-mark theory paper` : ''}</p>}
                  <div className="mt-2 max-w-md"><StatusStrip counts={s.status_counts} className="mb-2 h-1.5" /><StatusCounts counts={s.status_counts} /></div>
                </div>
              </div>
              <MasteryRing value={s.mastery} color={theme.ring} size={104} stroke={10} label="Mastery" />
            </header>
          )}
        </div>
        {loading && <div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>}
        {error && <ErrorBox message={error} />}
        {data && !s && <ErrorBox message="This subject isn't part of your class." />}
        {practice.error && <ErrorBox message={practice.error} />}

        {s && (
          <section aria-labelledby="chapters-title">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="chapters-title" className="text-lg font-semibold text-slate-900">Chapters</h2>
              <div role="group" aria-label="Filter topics" className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">
                {tab('all', 'All topics', s.topics)}
                {tab('attention', 'Needs attention', attention)}
              </div>
            </div>
            <div className="space-y-4">
              {s.chapters.filter(started).map((c) => <ChapterCard key={c.id} c={c} theme={theme} filter={filter} practice={practice} />)}
              {filter === 'all' && s.chapters.some((c) => !started(c)) && <NotStartedList chapters={s.chapters.filter((c) => !started(c))} />}
            </div>
          </section>
        )}
      </PageBody>
    </Layout>
  )
}
