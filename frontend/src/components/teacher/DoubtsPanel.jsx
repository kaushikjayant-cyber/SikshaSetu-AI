import { Link } from 'react-router-dom'
import { ErrorBox, Loading } from '../Status'
import { Icon } from '../ui'
import { useApi } from '../../hooks/useApi'
import { EmptyState, KpiCard, Pill, SectionCard } from './kit'
import { linkCls } from './format'

// Doubts tab: anonymous summary of questions students asked the AI tutor (GET /teacher/classes/{id}/doubts).
export default function DoubtsPanel({ classId }) {
  const { data, error, loading } = useApi(`/teacher/classes/${classId}/doubts`)
  if (loading) return <Loading />
  if (error) return <ErrorBox message={error} />
  const d = data
  const maxAsked = Math.max(1, ...d.chapters.map((c) => c.asked))
  const rated = d.helpful + d.not_helpful

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-slate-900">Tutor questions · last {d.days} days</h2>
        <Pill tone="accent" icon={<Icon name="shield" className="h-3.5 w-3.5" />}>Anonymous</Pill>
      </div>

      {d.total === 0 ? <EmptyState icon="chat" title={`No tutor questions in the last ${d.days} days`} /> : (
        <>
          <section aria-label="Doubt totals" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard label="Questions asked" value={d.total} icon="chat" />
            <KpiCard label="Answered from notes" value={d.answered} icon="book" tone="green" />
            <KpiCard label="Not in notes" value={d.not_found} icon="alert" tone={d.not_found ? 'amber' : 'neutral'} valueTone={d.not_found ? 'amber' : undefined} />
            <KpiCard label="Helpful / not" value={rated ? `${d.helpful} / ${d.not_helpful}` : '–'} icon="thumbUp" tone="accent"
              hint={rated ? `${rated} of ${d.total} rated` : 'None rated yet'} />
          </section>

          <div className="grid gap-6 lg:grid-cols-12">
            <SectionCard className="lg:col-span-5" icon="chart" title="Most asked chapters">
              <ul className="space-y-4">
                {d.chapters.map((c) => (
                  <li key={c.chapter_id}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="min-w-0"><span className="font-medium text-slate-800">{c.chapter}</span> <span className="text-xs text-slate-500">· {c.subject}</span></span>
                      <span className="shrink-0 font-semibold tabular-nums text-slate-900">{c.asked}</span>
                    </div>
                    <div className="mt-1.5 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100" role="img"
                      aria-label={`${c.asked} questions, ${c.asked - c.not_found} answered from notes, ${c.not_found} not found`}>
                      <div className="rounded-l-full bg-brand-600" style={{ width: `${((c.asked - c.not_found) / maxAsked) * 100}%` }} />
                      {c.not_found > 0 && <div className="bg-amber-500" style={{ width: `${(c.not_found / maxAsked) * 100}%` }} />}
                    </div>
                    {c.not_found > 0 && <p className="mt-1 text-xs text-amber-800">{c.not_found} not found in notes</p>}
                  </li>
                ))}
              </ul>
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-brand-600" aria-hidden="true" />Answered from notes</span>
                <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />Not found in notes</span>
              </p>
            </SectionCard>

            <SectionCard className="lg:col-span-7" icon="history" title="Recent questions" bodyClass="px-5 py-2">
              <QuestionList items={d.recent} />
            </SectionCard>
          </div>

          <SectionCard icon="alert" title="Not answered from notes"
            action={<Link to="/teacher/materials" className={`inline-flex items-center gap-1.5 ${linkCls}`}><Icon name="file" className="h-4 w-4" />Add material</Link>}
            bodyClass="px-5 py-2">
            {d.not_found_recent.length === 0
              ? <p className="py-4 text-sm text-slate-500">All questions were answered from notes.</p>
              : <QuestionList items={d.not_found_recent} />}
          </SectionCard>
        </>
      )}
    </div>
  )
}

function QuestionList({ items }) {
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((q, i) => (
        <li key={`${q.date}-${i}`} className="flex flex-wrap items-start justify-between gap-2 py-3">
          <div className="min-w-0">
            <p className="text-slate-900">“{q.question}”</p>
            <p className="mt-0.5 text-xs text-slate-500">{q.chapter} · {q.subject} · {q.date}</p>
          </div>
          {q.found ? <Pill tone="green" icon="✓">Answered from notes</Pill> : <Pill tone="amber" icon="!">Not in notes</Pill>}
        </li>
      ))}
    </ul>
  )
}
