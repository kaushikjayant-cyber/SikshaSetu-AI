import { Link } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox } from '../../components/Status'
import { Icon, PageHeader } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { MasteryRing, PageBody, Skeleton, StatusCounts, StatusStrip, SubjectIcon } from '../../components/student/kit'
import { subjectTheme, toPct } from '../../components/student/theme'

function SubjectCard({ s }) {
  const theme = subjectTheme(s.name)
  const practised = s.chapters.filter((c) => c.coverage > 0).length
  return (
    <article className={`flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br ${theme.soft} to-white shadow-sm`}>
      <div className="flex items-start justify-between gap-4 p-5">
        <div className="min-w-0">
          <SubjectIcon name={s.name} className="h-12 w-12" iconClass="h-6 w-6" />
          <h2 className="mt-4 font-display text-xl font-bold text-slate-900">{s.name}</h2>
          <p className="text-sm text-slate-600">
            Class {s.grade} · {s.chapters.length} chapter{s.chapters.length === 1 ? '' : 's'} · {s.topics} topics
          </p>
        </div>
        <MasteryRing value={s.mastery} color={theme.ring} size={96} stroke={10} />
      </div>

      <div className="space-y-4 border-t border-slate-200/70 bg-white/70 p-5">
        <div>
          <StatusStrip counts={s.status_counts} className="mb-2 h-2" />
          <StatusCounts counts={s.status_counts} />
        </div>

        <ul className="space-y-1.5 text-sm">
          {s.chapters.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-slate-700" title={c.title}><span className="text-slate-500">Ch {c.number}</span> · {c.title}</span>
              <span className="shrink-0 tabular-nums font-semibold text-slate-900">{toPct(c.mastery) ?? '–'}{c.mastery !== null ? '%' : ''}</span>
            </li>
          ))}
        </ul>

        {s.focus_topics.length > 0 ? (
          <div className="rounded-xl bg-red-50 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-red-800"><Icon name="target" className="h-3.5 w-3.5" />Focus topics</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {s.focus_topics.map((f) => <li key={f.id} className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-red-800 ring-1 ring-red-200">{f.name}</li>)}
            </ul>
          </div>
        ) : (
          <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
            <Icon name="check" className="h-4 w-4" />No focus topics right now.
          </p>
        )}
        <p className="text-xs tabular-nums text-slate-500">{practised} of {s.chapters.length} chapter{s.chapters.length === 1 ? '' : 's'} practised</p>
      </div>

      <div className="mt-auto flex flex-wrap gap-2 border-t border-slate-200/70 bg-white p-5">
        <Link to={`/student/subjects/${s.id}`}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          Open subject <Icon name="arrow" className="h-4 w-4" />
        </Link>
        <Link to={`/student/tutor?subject=${s.id}`}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
          <Icon name="chat" className="h-4 w-4" />Ask a doubt
        </Link>
      </div>
    </article>
  )
}

export default function Subjects() {
  const { data, error, loading } = useApi('/me/subjects')
  return (
    <Layout>
      <PageBody>
        <PageHeader title="My subjects" subtitle="Chapters, topic progress and quizzes." />
        {error && <ErrorBox message={error} />}
        {(loading || data?.length > 0) && (
          <div className="grid items-stretch gap-4 md:grid-cols-2">
            {loading && <><Skeleton className="h-96" /><Skeleton className="h-96" /></>}
            {data?.map((s) => <SubjectCard key={s.id} s={s} />)}
          </div>
        )}
        {data?.length === 0 && <p className="text-sm text-slate-500">No subjects set up for your class yet.</p>}
      </PageBody>
    </Layout>
  )
}
