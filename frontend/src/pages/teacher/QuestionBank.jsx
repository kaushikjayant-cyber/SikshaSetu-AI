import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import ChapterPicker from '../../components/ChapterPicker'
import { ErrorBox, Loading } from '../../components/Status'
import { api } from '../../api/client'
import { useApi } from '../../hooks/useApi'
import { btnPrimary, btnSecondary, Icon, PageHeader } from '../../components/ui'
import { EmptyState, Pill } from '../../components/teacher/kit'
import { selectCls } from '../../components/teacher/format'

const EMPTY = { topic_id: '', stem: '', options: ['', '', '', ''], correct_index: 0, explanation: '', difficulty: 'medium' }
const fieldCls = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500'
const inputCls = `mt-1 ${fieldCls}`
const smallBtn = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500'

function QuestionForm({ topics, initial, onSave, onCancel, saving, error }) {
  const [f, setF] = useState(initial || EMPTY)
  const setOpt = (i, v) => setF({ ...f, options: f.options.map((o, j) => (j === i ? v : o)) })
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSave({ ...f, topic_id: Number(f.topic_id) }) }}
      className="space-y-4 rounded-2xl border border-brand-100 bg-brand-50/40 p-5"
    >
      <p className="font-display text-base font-semibold text-slate-900">{initial ? 'Edit question' : 'New question'}</p>
      {!initial && (
        <label className="block text-sm font-medium text-slate-700">Topic
          <select required value={f.topic_id} onChange={(e) => setF({ ...f, topic_id: e.target.value })} className={inputCls}>
            <option value="">Select a topic…</option>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      )}
      <label className="block text-sm font-medium text-slate-700">Question
        <textarea required rows={2} value={f.stem} onChange={(e) => setF({ ...f, stem: e.target.value })} className={inputCls} />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-700">Options (select the correct one)</legend>
        {f.options.map((o, i) => (
          <div key={i} className={`flex items-center gap-2 rounded-lg p-1 ${f.correct_index === i ? 'bg-green-50 ring-1 ring-green-200' : ''}`}>
            <input type="radio" name="correct" aria-label={`Option ${i + 1} is correct`} checked={f.correct_index === i}
              onChange={() => setF({ ...f, correct_index: i })} className="h-4 w-4 accent-green-700" />
            <input required value={o} onChange={(e) => setOpt(i, e.target.value)} aria-label={`Option ${i + 1}`}
              className={`${fieldCls} flex-1`} />
          </div>
        ))}
      </fieldset>
      <label className="block text-sm font-medium text-slate-700">Explanation <span className="font-normal text-slate-500">(required to approve)</span>
        <textarea rows={2} value={f.explanation} onChange={(e) => setF({ ...f, explanation: e.target.value })} className={inputCls} />
      </label>
      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">Difficulty
        <select value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value })} className={selectCls}>
          <option>easy</option><option>medium</option><option>hard</option>
        </select>
      </label>
      {error && <ErrorBox message={error} />}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={btnPrimary}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} className={btnSecondary}>Cancel</button>
      </div>
    </form>
  )
}

export default function QuestionBank() {
  const [params] = useSearchParams()
  const [chapterId, setChapterId] = useState(() => Number(params.get('chapter')) || null)
  const [status, setStatus] = useState('')
  const [version, setVersion] = useState(0)
  const [mode, setMode] = useState(null) // null | 'new' | question id being edited
  const [genTopic, setGenTopic] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ type: '', text: '' })

  const chapter = useApi(chapterId ? `/chapters/${chapterId}` : null)
  const questions = useApi(chapterId ? `/teacher/questions?chapter_id=${chapterId}${status ? `&status=${status}` : ''}` : null, version)
  const topics = chapter.data?.topics || []
  const refresh = () => setVersion((v) => v + 1)
  const drafts = questions.data?.filter((q) => q.status === 'draft').length || 0
  const approved = questions.data?.filter((q) => q.status === 'approved').length || 0

  // scope 'form': errors show inside the open form, next to Save. scope 'page': a toast that stays in view.
  async function run(fn, okText, scope = 'page') {
    setBusy(true)
    setMsg({ type: '', text: '' })
    try {
      await fn()
      if (okText) setMsg({ type: 'ok', text: okText, scope: 'page' })
      setMode(null)
      refresh()
    } catch (e) {
      setMsg({ type: 'error', text: e.message, scope })
    } finally {
      setBusy(false)
    }
  }

  // Success toasts fade on their own; errors stay until closed.
  useEffect(() => {
    if (msg.type !== 'ok') return
    const t = setTimeout(() => setMsg({ type: '', text: '' }), 4000)
    return () => clearTimeout(t)
  }, [msg])

  const formError = msg.type === 'error' && msg.scope === 'form' ? msg.text : ''
  const openForm = (m) => { setMsg({ type: '', text: '' }); setMode(m) }

  const generate = () => run(
    async () => {
      const r = await api('/teacher/questions/generate', { method: 'POST', body: { chapter_id: chapterId, topic_id: Number(genTopic), n: 5 } })
      setMsg({ type: 'ok', text: `${r.length} draft${r.length === 1 ? '' : 's'} created. Review, then approve.` })
    }, '')

  return (
    <Layout title="Teacher">
      <div className="space-y-6">
        <PageHeader title="Question bank" subtitle="Only approved questions reach students."
          actions={<button type="button" onClick={() => openForm('new')} disabled={!chapterId} className={btnPrimary}><Icon name="plus" className="h-4 w-4" />Add question</button>} />

        <section className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12" aria-label="Choose questions">
          <div className="flex min-w-0 flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
            <ChapterPicker value={chapterId} onChange={(id) => { setChapterId(id); setGenTopic(''); setMode(null) }} />
            <label className="text-sm"><span className="mr-2 font-medium">Show</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls}>
                <option value="">All</option><option value="draft">Drafts</option><option value="approved">Approved</option>
              </select>
            </label>
            {questions.data && (
              <p className="flex gap-2 text-xs" aria-live="polite">
                <Pill tone="green">{approved} approved</Pill><Pill tone="amber">{drafts} draft{drafts === 1 ? '' : 's'}</Pill>
              </p>
            )}
          </div>

          <div className="min-w-0 rounded-2xl border border-brand-100 bg-linear-to-br from-brand-50 to-white p-5 shadow-sm lg:col-span-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-700"><Icon name="sparkle" className="h-4 w-4" />Draft with AI</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <select value={genTopic} onChange={(e) => setGenTopic(e.target.value)} aria-label="Topic for AI drafts" className={`${selectCls} min-w-0 flex-1 basis-44`}>
                <option value="">Choose topic…</option>
                {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="button" disabled={!genTopic || busy} onClick={generate} className={btnPrimary}>
                {busy ? 'Working…' : 'Generate 5 drafts'}
              </button>
            </div>
          </div>
        </section>

        <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-40 flex justify-center sm:inset-x-auto sm:right-6">
          {msg.text && msg.scope !== 'form' && (
            <div className={`pointer-events-auto flex max-w-md items-start gap-2 rounded-xl px-4 py-3 text-sm shadow-lg ring-1 ring-inset ${msg.type === 'error' ? 'bg-red-50 text-red-900 ring-red-200' : 'bg-green-50 text-green-800 ring-green-200'}`}>
              <Icon name={msg.type === 'error' ? 'alert' : 'check'} className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1">{msg.text}</span>
              <button type="button" onClick={() => setMsg({ type: '', text: '' })} aria-label="Dismiss"
                className="-my-1 -mr-2 rounded-md p-1 opacity-70 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {mode === 'new' && (
          <QuestionForm topics={topics} saving={busy} error={formError} onCancel={() => setMode(null)}
            onSave={(f) => run(() => api('/teacher/questions', { method: 'POST', body: { ...f, chapter_id: chapterId } }), 'Draft saved.', 'form')} />
        )}

        {questions.loading && <Loading />}
        {questions.error && <ErrorBox message={questions.error} />}
        <ul className="space-y-4">
          {questions.data?.map((q) => (
            <li key={q.id} className={mode === q.id ? '' : `rounded-2xl border bg-white p-5 shadow-sm ${q.status === 'draft' ? 'border-amber-200' : 'border-slate-200'}`}>
              {mode === q.id ? (
                <QuestionForm topics={topics} initial={q} saving={busy} error={formError} onCancel={() => setMode(null)}
                  onSave={(f) => run(() => api(`/teacher/questions/${q.id}`, { method: 'PATCH', body: { stem: f.stem, options: f.options, correct_index: f.correct_index, explanation: f.explanation, difficulty: f.difficulty } }), 'Question updated.', 'form')} />
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {q.status === 'approved' ? <Pill tone="green" icon="✓">Approved</Pill> : <Pill tone="amber" icon="●">Draft</Pill>}
                    <span className="font-medium text-slate-600">{q.topic}</span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">{q.source === 'ai' ? 'AI-written' : 'Teacher-written'}</span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 capitalize text-slate-700">{q.difficulty}</span>
                    {q.varies && (
                      <span className="rounded-md bg-brand-50 px-2 py-0.5 text-brand-700"
                        title="Students get new numbers each time they take a quiz. Editing the question, options or answer turns this off.">
                        New numbers each attempt
                      </span>
                    )}
                  </div>
                  <p className="mt-3 font-medium text-slate-900">{q.stem}</p>
                  <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
                    {q.options.map((o, i) => (
                      <li key={i} className={`rounded-lg px-3 py-1.5 ${i === q.correct_index ? 'bg-green-50 font-semibold text-green-800 ring-1 ring-inset ring-green-200' : 'bg-slate-50 text-slate-700'}`}>
                        <span aria-hidden="true">{i === q.correct_index ? '✓ ' : `${String.fromCharCode(65 + i)}. `}</span>
                        {i === q.correct_index && <span className="sr-only">Correct answer: </span>}{o}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-sm text-slate-600"><b className="text-slate-800">Explanation:</b> {q.explanation || <em>none yet</em>}</p>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {q.status === 'draft'
                      ? <button type="button" disabled={busy} onClick={() => run(() => api(`/teacher/questions/${q.id}`, { method: 'PATCH', body: { status: 'approved' } }), 'Question approved.')} className={`${smallBtn} border-green-700 bg-green-700 text-white hover:bg-green-800`}><Icon name="check" className="h-4 w-4" />Approve</button>
                      : <button type="button" disabled={busy} onClick={() => run(() => api(`/teacher/questions/${q.id}`, { method: 'PATCH', body: { status: 'draft' } }), 'Moved back to drafts.')} className={`${smallBtn} border-slate-300 bg-white text-slate-700 hover:bg-slate-100`}>Unapprove</button>}
                    <button type="button" onClick={() => openForm(q.id)} className={`${smallBtn} border-slate-300 bg-white text-slate-700 hover:bg-slate-100`}>Edit</button>
                    <button type="button" disabled={busy} onClick={() => window.confirm('Delete this question?') && run(() => api(`/teacher/questions/${q.id}`, { method: 'DELETE' }), 'Question deleted.')} className={`${smallBtn} border-red-300 bg-white text-red-700 hover:bg-red-50`}>Delete</button>
                  </div>
                </>
              )}
            </li>
          ))}
          {questions.data?.length === 0 && <li><EmptyState icon="quiz" title="No questions yet" /></li>}
        </ul>
      </div>
    </Layout>
  )
}
