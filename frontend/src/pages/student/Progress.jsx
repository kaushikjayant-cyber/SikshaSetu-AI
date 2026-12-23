import { useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../../components/Layout'
import StatusBadge, { pct, STATUS } from '../../components/StatusBadge'
import { ErrorBox } from '../../components/Status'
import { Icon, PageHeader } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { PageBody, Skeleton, StatusStrip, SubjectIcon } from '../../components/student/kit'
import { STATUS_ORDER } from '../../components/student/theme'
import { usePractice } from '../../components/student/usePractice'

const FILTERS = ['all', 'needs_support', 'developing', 'secure', 'insufficient']

function evidenceText(t) {
  if (!t.responses) return 'No answers yet'
  if (t.status === 'insufficient') return `${t.responses} of ${t.needed_responses ?? 5} answers needed`
  return `${t.correct}/${t.responses} correct · ${pct(t.accuracy)} · ${t.attempts} quiz${t.attempts === 1 ? '' : 'zes'}`
}

function TopicCard({ t, practice }) {
  const s = STATUS[t.status] || STATUS.insufficient
  return (
    <li className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 pl-5 shadow-sm">
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: s.color }} aria-hidden="true" />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">{t.name}</p>
          <p className="text-xs text-slate-500">Ch {t.chapter_number} · {t.chapter}</p>
        </div>
        <StatusBadge status={t.status} />
      </div>
      <p className="mt-2 text-sm tabular-nums text-slate-600">{evidenceText(t)}</p>
      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        <button type="button" onClick={() => practice.practise(t.id)} disabled={!!practice.pendingId} aria-label={`Practise ${t.name}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <Icon name="quiz" className="h-3.5 w-3.5" />{practice.pendingId === t.id ? 'Preparing…' : 'Practise'}
        </button>
        <Link to={`/student/tutor?chapter=${t.chapter_id}`} aria-label={`Ask the tutor about ${t.chapter}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
          <Icon name="chat" className="h-3.5 w-3.5" />Ask tutor
        </Link>
      </div>
    </li>
  )
}

function rulesText(r) {
  if (!r) return ''
  if (r.window == null) return r.text || ''
  const below = Math.round((r.needs_support_below ?? 0.5) * 100)
  const secure = Math.round((r.secure_at ?? 0.75) * 100)
  return `Each topic uses your last ${r.window} answers, once you have at least ${r.min_responses} answers from ${r.min_attempts} quizzes. `
    + `Below ${below}%: needs support · ${below}–${secure - 1}%: developing · ${secure}%+: secure.`
}

export default function Progress() {
  const { data, error, loading } = useApi('/me/progress')
  const practice = usePractice()
  const [filter, setFilter] = useState('all')

  // Only topics with at least one answer: the rest of the syllabus has nothing to show yet.
  const topics = data ? data.topics.filter((t) => t.responses > 0).sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]) : []
  const focus = topics.filter((t) => t.status === 'needs_support')
  const counts = topics.reduce((acc, t) => ({ ...acc, [t.status]: (acc[t.status] || 0) + 1 }), {})
  const shown = filter === 'all' ? topics : topics.filter((t) => t.status === filter)
  const bySubject = []
  for (const t of shown) {
    let g = bySubject.find((x) => x.id === t.subject_id)
    if (!g) bySubject.push((g = { id: t.subject_id, name: t.subject, topics: [] }))
    g.topics.push(t)
  }

  return (
    <Layout>
      <PageBody>
        <PageHeader title="My progress" subtitle="Based on your recent quiz answers. A topic appears here after your first answer on it." />
        {loading && <div className="space-y-4"><Skeleton className="h-28" /><Skeleton className="h-64" /></div>}
        {error && <ErrorBox message={error} />}
        {practice.error && <ErrorBox message={practice.error} />}

        {data && (
          <>
            <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <section className="theme-light rounded-2xl bg-gradient-to-br from-brand-700 to-brand-600 p-5 text-white shadow-md" aria-label="What to work on">
                <h2 className="flex items-center gap-2 text-base font-semibold"><Icon name="target" className="h-5 w-5" />What to work on next</h2>
                {focus.length === 0
                  ? <p className="mt-4 text-sm text-brand-100">No topic flagged right now.</p>
                  : (
                    <ul className="mt-4 space-y-2">
                      {focus.map((t) => (
                        <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2">
                          <span className="min-w-0 text-sm"><b>{t.name}</b> <span className="text-brand-100">· {t.subject}</span></span>
                          <button type="button" onClick={() => practice.practise(t.id)} disabled={!!practice.pendingId} aria-label={`Practise ${t.name}`}
                            className="shrink-0 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                            {practice.pendingId === t.id ? 'Preparing…' : 'Practise'}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-label="Topic summary">
                <h2 className="text-base font-semibold text-slate-900">{topics.length} topic{topics.length === 1 ? '' : 's'} practised</h2>
                <StatusStrip counts={counts} className="mt-4 h-3" />
                <dl className="mt-4 grid grid-cols-2 gap-2">
                  {['needs_support', 'developing', 'secure', 'insufficient'].map((k) => (
                    <div key={k} className={`rounded-xl px-3 py-2 ${STATUS[k].cls}`}>
                      <dt className="text-xs font-medium"><span aria-hidden="true">{STATUS[k].icon} </span>{STATUS[k].label}</dt>
                      <dd className="font-display text-xl font-bold tabular-nums">{counts[k] || 0}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>

            <div role="group" aria-label="Filter topics by status" className="flex flex-wrap gap-2">
              {FILTERS.map((f) => {
                const label = f === 'all' ? 'All topics' : STATUS[f].label
                const n = f === 'all' ? topics.length : counts[f] || 0
                return (
                  <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${filter === f ? 'bg-brand-600 text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'}`}>
                    {label}<span className={`rounded-full px-1.5 text-xs tabular-nums ${filter === f ? 'bg-white/20' : 'bg-slate-100'}`}>{n}</span>
                  </button>
                )
              })}
            </div>

            {shown.length === 0 && <p className="text-sm text-slate-500">No topics with this status.</p>}
            {bySubject.map((g) => (
              <section key={g.id} aria-labelledby={`subj-${g.id}`}>
                <div className="flex items-center gap-3">
                  <SubjectIcon name={g.name} className="h-9 w-9" iconClass="h-5 w-5" />
                  <h2 id={`subj-${g.id}`} className="text-lg font-semibold text-slate-900">{g.name}</h2>
                  <Link to={`/student/subjects/${g.id}`} className="ml-auto text-sm font-semibold text-brand-700 hover:underline">Open subject</Link>
                </div>
                <ul className="mt-4 grid items-stretch gap-4 md:grid-cols-2">
                  {g.topics.map((t) => <TopicCard key={t.id} t={t} practice={practice} />)}
                </ul>
              </section>
            ))}

            {data.rules && (
              <details className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700 shadow-sm">
                <summary className="cursor-pointer font-semibold text-slate-900">How gaps are flagged</summary>
                <p className="mt-2 leading-relaxed">{rulesText(data.rules)}</p>
              </details>
            )}
          </>
        )}
      </PageBody>
    </Layout>
  )
}
