import { Link } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox } from '../../components/Status'
import { STATUS } from '../../components/StatusBadge'
import { btnPrimary, Icon } from '../../components/ui'
import { useAuth } from '../../auth/AuthContext'
import { useApi } from '../../hooks/useApi'
import { AssignmentPills, KpiTile, PageBody, Panel, ProgressBar, Skeleton } from '../../components/student/kit'
import { dueInfo, isOpen, firstName, greeting, overallMastery, shortDate, STATUS_ORDER, subjectTheme, toPct } from '../../components/student/theme'
import { usePractice } from '../../components/student/usePractice'
import StreakCalendar from '../../components/student/StreakCalendar'

const WHITE_BTN = 'inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-brand-700 shadow-sm hover:bg-brand-50 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-600'

// Picks the chapter to continue: not fully covered first, else the one holding a focus topic, else lowest mastery.
function pickContinue(subjects) {
  const chapters = subjects.flatMap((s) => s.chapters.map((c) => ({ ...c, subject: s })))
  if (!chapters.length) return null
  const focusIds = new Set(subjects.flatMap((s) => s.focus_topics.map((f) => f.chapter_id)))
  const notCovered = chapters.filter((c) => c.coverage < 1).sort((a, b) => a.coverage - b.coverage)[0]
  const withFocus = chapters.find((c) => focusIds.has(c.id))
  const lowest = [...chapters].sort((a, b) => (a.mastery ?? 1) - (b.mastery ?? 1))[0]
  const chosen = notCovered || withFocus || lowest
  const focus = chosen.topics.filter((t) => t.status === 'needs_support' || t.status === 'developing')
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || (a.accuracy ?? 0) - (b.accuracy ?? 0))[0]
  return { ...chosen, focus }
}

// Compact "you have work to do" card, shown only while assignments are still open for submission.
function AssignmentsCard({ items }) {
  const next = items[0]
  const due = dueInfo(next)
  return (
    <section aria-labelledby="dash-assignments"
      className="flex flex-col gap-4 rounded-2xl border border-brand-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <Icon name="calendar" className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="dash-assignments" className="text-base font-semibold text-slate-900">
            {items.length} assignment{items.length === 1 ? '' : 's'} to do
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
            <span className="min-w-0 max-w-full truncate font-medium text-slate-800" title={next.title}>{next.title}</span>
            <AssignmentPills due={due} compulsory={next.compulsory} />
          </p>
          <p className={`mt-0.5 text-xs ${due.tone === 'soon' ? 'font-semibold text-warning' : 'text-slate-500'}`}>
            {next.subject} · {due.label}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Link to="/student/assignments" className="text-sm font-semibold text-brand-700 hover:underline">View all</Link>
        <Link to={`/student/quizzes/${next.quiz_id}`} className={btnPrimary}>Start <Icon name="arrow" className="h-4 w-4" /></Link>
      </div>
    </section>
  )
}

function ContinueCard({ item, practice }) {
  const theme = subjectTheme(item.subject.name)
  const cov = toPct(item.coverage) ?? 0
  return (
    <article className="theme-light relative flex h-full flex-col justify-between gap-5 overflow-hidden rounded-2xl bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 p-5 text-white shadow-md">
      <span className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" aria-hidden="true" />
      <span className="pointer-events-none absolute -bottom-16 right-10 h-32 w-32 rounded-full bg-accent-600/30" aria-hidden="true" />
      <div className="relative space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-100">Continue learning</span>
        </div>
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15"><Icon name={theme.icon} className="h-6 w-6" /></span>
          <div className="min-w-0">
            <p className="text-sm text-brand-100">{item.subject.name} · Chapter {item.number}</p>
            <h2 className="font-display text-xl font-bold leading-tight">{item.title}</h2>
          </div>
        </div>
        {item.focus && (
          <p className="rounded-xl bg-white/10 px-3 py-2 text-sm">
            Focus: <b>{item.focus.name}</b>
            {item.focus.accuracy !== null && item.focus.accuracy !== undefined && <span className="tabular-nums text-brand-100"> · {toPct(item.focus.accuracy)}%</span>}
          </p>
        )}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="mb-1 flex justify-between gap-2"><span className="text-brand-100">Practised</span><span className="font-semibold tabular-nums">{cov}%</span></div>
            <ProgressBar value={item.coverage} barClass="bg-white" className="h-2 bg-white/20" label="Topics practised in this chapter" />
          </div>
          <div>
            <div className="mb-1 flex justify-between gap-2"><span className="text-brand-100">Mastery</span><span className="font-semibold tabular-nums">{toPct(item.mastery) ?? '–'}{item.mastery !== null ? '%' : ''}</span></div>
            <ProgressBar value={item.mastery} barClass="bg-accent-100" className="h-2 bg-white/20" label="Chapter mastery" />
          </div>
        </div>
      </div>
      <div className="relative flex flex-wrap gap-2 border-t border-white/15 pt-4">
        {item.focus ? (
          <button type="button" onClick={() => practice.practise(item.focus.id)} disabled={!!practice.pendingId}
            className={WHITE_BTN}>
            <Icon name="quiz" className="h-4 w-4" />{practice.pendingId === item.focus.id ? 'Preparing…' : 'Practise'}
          </button>
        ) : item.quiz ? (
          <Link to={`/student/quizzes/${item.quiz.id}`} className={WHITE_BTN}>
            <Icon name="quiz" className="h-4 w-4" />Take quiz
          </Link>
        ) : null}
        <Link to={`/student/tutor?chapter=${item.id}`}
          className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <Icon name="sparkle" className="h-4 w-4" />Ask tutor
        </Link>
        <Link to={`/student/chapters/${item.id}`}
          className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold text-brand-100 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
          Open chapter <Icon name="arrow" className="h-4 w-4" />
        </Link>
      </div>
    </article>
  )
}

export default function StudentDashboard() {
  const { user } = useAuth()
  const subjects = useApi('/me/subjects')
  const activity = useApi('/me/activity')
  const attempts = useApi('/me/attempts')
  const assignments = useApi('/me/assignments')
  const practice = usePractice()
  const todo = (assignments.data || []).filter((a) => isOpen(a))

  const subs = subjects.data || []
  const mastery = subjects.data ? overallMastery(subs) : null
  const recent = attempts.data?.slice(0, 5) ?? []
  const avg = recent.length ? Math.round((recent.reduce((s, a) => s + (a.total ? a.score / a.total : 0), 0) / recent.length) * 100) : null
  const grade = subs[0]?.grade
  const className = user?.class_name ? `Class ${user.class_name}` : grade ? `Class ${grade}` : null

  const allTopics = subs.flatMap((s) => s.chapters.flatMap((c) => c.topics.map((t) => ({ ...t, chapterId: c.id, subject: s.name }))))
  const evidenced = allTopics.filter((t) => t.status !== 'insufficient')
  const strengths = [...evidenced].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || (a.accuracy ?? 0) - (b.accuracy ?? 0))
  const pills = [...strengths.filter((t) => t.status !== 'secure').slice(0, 3), ...strengths.filter((t) => t.status === 'secure').reverse().slice(0, 3)]
  const needs = allTopics.filter((t) => t.status === 'needs_support')
  const recommended = (needs.length ? needs : allTopics.filter((t) => t.status === 'developing'))
    .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0)).slice(0, 3)
  const chapterSubject = Object.fromEntries(subs.flatMap((s) => s.chapters.map((c) => [c.id, s.name])))
  const cont = subjects.data ? pickContinue(subs) : null

  return (
    <Layout>
      <PageBody>
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            {className && <p className="text-sm font-medium text-brand-600">{className}</p>}
            <h1 className="mt-0.5 text-2xl font-bold text-slate-900 md:text-3xl">{greeting()}, {firstName(user?.name)}!</h1>
          </div>
          {activity.data?.longest_streak > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-800">
              <Icon name="flame" className="h-4 w-4" />{activity.data.streak_days}-day streak
              <span className="font-medium text-amber-700">· best {activity.data.longest_streak}</span>
            </span>
          )}
        </header>

        {todo.length > 0 && <AssignmentsCard items={todo} />}

        {subjects.error && <ErrorBox message={subjects.error} />}
        {practice.error && <ErrorBox message={practice.error} />}

        <section aria-label="Key numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiTile label="Overall mastery" icon="target" value={mastery === null ? '–' : `${toPct(mastery)}%`}
            hint={subjects.data ? `${evidenced.length} topic${evidenced.length === 1 ? '' : 's'}` : ' '} />
          <KpiTile label="Study streak" icon="flame" iconClass="text-amber-700 bg-amber-50"
            value={activity.data ? `${activity.data.streak_days} day${activity.data.streak_days === 1 ? '' : 's'}` : '–'}
            hint={activity.data ? `Best streak: ${activity.data.longest_streak} day${activity.data.longest_streak === 1 ? '' : 's'}` : ' '} />
          <KpiTile label="Quiz average" icon="quiz" iconClass="text-accent-700 bg-accent-50" value={avg === null ? '–' : `${avg}%`}
            hint={recent.length ? `Last ${recent.length} quiz${recent.length === 1 ? '' : 'zes'}` : 'No quizzes yet'} />
          <KpiTile label="Subjects" icon="layers" value={subjects.data ? subs.length : '–'}
            hint={subjects.data ? `${subs.reduce((n, s) => n + s.chapters.length, 0)} chapters` : ' '} />
        </section>

        <section className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            {subjects.loading ? <Skeleton className="h-72" /> : cont ? <ContinueCard item={cont} practice={practice} /> : (
              <Panel title="Continue learning" className="h-full"><p className="text-sm text-slate-500">No chapters yet.</p></Panel>
            )}
          </div>
          <Panel className="h-full lg:col-span-7" title="Study streak" icon="flame"
            action={activity.data && <span className="text-right text-xs font-medium tabular-nums text-slate-500">This week: {activity.data.answers_this_week} answers · {activity.data.doubts_this_week} doubt{activity.data.doubts_this_week === 1 ? '' : 's'}</span>}>
            {activity.loading && <Skeleton className="h-52" />}
            {activity.error && <ErrorBox message={activity.error} />}
            {activity.data && <StreakCalendar activity={activity.data} />}
          </Panel>
        </section>

        <section className="grid items-stretch gap-4 md:grid-cols-2 2xl:grid-cols-3">
          <Panel className="h-full" title="Topic strengths & gaps" action={<Link to="/student/progress" className="text-sm font-semibold text-brand-700 hover:underline">All topics</Link>}>
            {subjects.loading && <Skeleton className="h-40" />}
            {subjects.data && pills.length === 0 && <p className="text-sm text-slate-500">Not enough quiz answers yet.</p>}
            <ul className="space-y-2">
              {pills.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-xl bg-slate-50 px-3 py-2.5">
                  <span className="min-w-0 flex-1 basis-40">
                    <span className="block text-sm font-medium leading-snug text-slate-900">{t.name}</span>
                    <span className="text-xs text-slate-500">{t.subject}</span>
                  </span>
                  <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${STATUS[t.status].cls}`}>
                    <span aria-hidden="true">{STATUS[t.status].icon}</span>{toPct(t.accuracy)}% · {STATUS[t.status].label}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel className="h-full" title="Recent scores" action={<Link to="/student/progress" className="text-sm font-semibold text-brand-700 hover:underline">Progress</Link>}>
            {attempts.loading && <Skeleton className="h-40" />}
            {attempts.error && <ErrorBox message={attempts.error} />}
            {attempts.data?.length === 0 && <p className="text-sm text-slate-500">No quizzes taken yet.</p>}
            <ul className="divide-y divide-slate-100">
              {recent.slice(0, 4).map((a) => {
                const p = a.total ? Math.round((a.score / a.total) * 100) : 0
                const tone = p >= 75 ? 'text-emerald-700' : p >= 50 ? 'text-amber-700' : 'text-red-700'
                return (
                  <li key={a.id}>
                    <Link to={`/student/attempts/${a.id}`} className="flex items-center justify-between gap-3 rounded-lg py-2.5 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-slate-900">{a.quiz_title.replace(/: Chapter Quiz$/, '')}</span>
                        <span className="text-xs text-slate-500">{chapterSubject[a.chapter_id] || 'Quiz'} · {shortDate(a.submitted_at)}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-display text-lg font-bold tabular-nums text-slate-900">{a.score}/{a.total}</span>
                        <span className={`text-xs font-semibold tabular-nums ${tone}`}>{p}%</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Panel>

          <Panel className="h-full md:col-span-2 2xl:col-span-1" title="Recommended next" icon="sparkle">
            {subjects.loading && <Skeleton className="h-40" />}
            {subjects.data && recommended.length === 0 && (
              <p className="text-sm text-slate-500">Nothing flagged right now.</p>
            )}
            <ul className="space-y-2.5">
              {recommended.map((t) => (
                <li key={t.id} className="rounded-xl border border-slate-200 p-3">
                  <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.subject} · <span className="tabular-nums">{toPct(t.accuracy)}%</span> correct</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" onClick={() => practice.practise(t.id)} disabled={!!practice.pendingId}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                      <Icon name="quiz" className="h-3.5 w-3.5" />{practice.pendingId === t.id ? 'Preparing…' : 'Practise'}
                    </button>
                    <Link to={`/student/tutor?chapter=${t.chapterId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                      <Icon name="chat" className="h-3.5 w-3.5" />Ask a doubt
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </section>

      </PageBody>
    </Layout>
  )
}
