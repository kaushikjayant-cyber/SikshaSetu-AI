import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BASE, tokenStore } from '../../api/client'
import Layout from '../../components/Layout'
import StatusBadge from '../../components/StatusBadge'
import { ErrorBox } from '../../components/Status'
import TutorChat from '../../components/TutorChat'
import { useApi } from '../../hooks/useApi'
import { Icon } from '../../components/ui'
import { BackLink, MasteryRing, PageBody, Panel, ProgressBar, Skeleton, SubjectIcon } from '../../components/student/kit'
import { subjectTheme, toPct } from '../../components/student/theme'
import { usePractice } from '../../components/student/usePractice'

export default function Chapter() {
  const { id } = useParams()
  const { data: ch, error, loading } = useApi(`/chapters/${id}`)
  const mine = useApi('/me/subjects') // adds the student's own status per topic; the page still works without it
  const practice = usePractice()
  const [materialError, setMaterialError] = useState('')

  async function openMaterial(materialId) {
    setMaterialError('')
    // Open the tab right away (inside the click) so pop-up blockers allow it, then load the file into it.
    const win = window.open('', '_blank')
    try {
      const res = await fetch(`${BASE}/materials/${materialId}/file`, { headers: { Authorization: `Bearer ${tokenStore.get()}` } })
      if (!res.ok) throw new Error(String(res.status))
      const url = URL.createObjectURL(await res.blob())
      if (win) win.location.href = url
      else window.open(url, '_blank')
    } catch {
      win?.close()
      setMaterialError('Could not open this material.')
    }
  }

  const progress = mine.data?.flatMap((s) => s.chapters).find((c) => c.id === Number(id))
  const topicInfo = Object.fromEntries((progress?.topics || []).map((t) => [t.id, t]))
  const theme = subjectTheme(ch?.subject.name)

  return (
    <Layout>
      <PageBody>
        <div>
          <BackLink to={ch ? `/student/subjects/${ch.subject.id}` : '/student/subjects'}>{ch ? ch.subject.name : 'My subjects'}</BackLink>
          {ch && (
            <header className={`mt-3 flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-gradient-to-br ${theme.soft} to-white p-5 shadow-sm`}>
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <SubjectIcon name={ch.subject.name} className="h-14 w-14" iconClass="h-7 w-7" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-brand-600">
                    {ch.subject.name} · Class {ch.subject.grade} · Chapter {ch.number}
                    {ch.board_marks ? <span className="font-medium text-slate-600"> · {ch.board_marks} of {ch.subject.board_total} marks ({ch.subject.board})</span> : null}
                  </p>
                  <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{ch.title}</h1>
                  {ch.title_hi && <p lang="hi" className="text-sm text-slate-600">{ch.title_hi}</p>}
                  {progress && (
                    <div className="mt-2 flex max-w-xs items-center gap-2 text-xs text-slate-600">
                      <span className="shrink-0">Practised</span>
                      <ProgressBar value={progress.coverage} barClass={theme.bar} label="Topics practised" />
                      <span className="shrink-0 font-semibold tabular-nums">{toPct(progress.coverage) ?? 0}%</span>
                    </div>
                  )}
                </div>
              </div>
              {progress && <MasteryRing value={progress.mastery} color={theme.ring} size={96} />}
            </header>
          )}
        </div>
        {loading && <div className="space-y-4"><Skeleton className="h-36" /><Skeleton className="h-72" /></div>}
        {error && <ErrorBox message={error} />}
        {ch && (practice.error || materialError) && <ErrorBox message={practice.error || materialError} />}
        {ch && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="space-y-6">
              <Panel title="Topics in this chapter" icon="layers">
                <ul className="divide-y divide-slate-100">
                  {ch.topics.map((t) => {
                    const info = topicInfo[t.id]
                    return (
                      <li key={t.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900">{t.name}</p>
                          {info && <p className="text-xs tabular-nums text-slate-500">{info.responses ? `${toPct(info.accuracy)}% correct` : 'Not attempted yet'}</p>}
                        </div>
                        <div className="flex items-center gap-2">
                          {info && <StatusBadge status={info.status} />}
                          {t.has_questions !== false && (
                            <button type="button" onClick={() => practice.practise(t.id)} disabled={!!practice.pendingId} aria-label={`Practise ${t.name}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-brand-600 px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                              <Icon name="quiz" className="h-3.5 w-3.5" />{practice.pendingId === t.id ? 'Preparing…' : 'Practise'}
                            </button>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </Panel>

              <Panel title="Quizzes" icon="quiz">
                {ch.quizzes.length === 0 && <p className="text-sm text-slate-500">No quizzes yet.</p>}
                <ul className="space-y-2">
                  {ch.quizzes.map((q) => {
                    const stats = progress?.quiz?.id === q.id ? progress.quiz : null
                    return (
                      <li key={q.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-slate-900">{q.title}</span>
                          <span className="text-xs text-slate-500">
                            {q.question_count} questions{stats?.attempts ? ` · best ${stats.best_pct}% · ${stats.attempts} attempt${stats.attempts === 1 ? '' : 's'}` : ''}
                          </span>
                        </span>
                        {q.question_count > 0 && (
                          <Link to={`/student/quizzes/${q.id}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                            Take quiz
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </Panel>

              <Panel title="Learning material" icon="book">
                {ch.materials.length === 0
                  ? <p className="text-sm text-slate-500">No material added yet.</p>
                  : <ul className="space-y-2">{ch.materials.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                      <span className="flex min-w-0 items-center gap-2 text-sm text-slate-800" title={m.title}>
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-accent-700"><Icon name="file" className="h-4 w-4" /></span>
                        <span className="truncate">{m.title}</span>
                      </span>
                      <button type="button" onClick={() => openMaterial(m.id)} aria-label={`Open ${m.title}`}
                        className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                        Open
                      </button>
                    </li>
                  ))}</ul>}
              </Panel>
            </div>

            <div className="lg:sticky lg:top-6 lg:self-start">
              {ch.materials.length > 0
                ? <TutorChat chapter={{ id: ch.id, title: ch.title }} />
                : (
                  <Panel title="Ask the AI tutor" icon="chat">
                    <p className="text-sm text-slate-600">The tutor answers only from study notes your teacher has added. This chapter has none yet, so ask your teacher in class for now.</p>
                  </Panel>
                )}
            </div>
          </div>
        )}
      </PageBody>
    </Layout>
  )
}
