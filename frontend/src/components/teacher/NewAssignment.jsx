import { useId, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { useApi } from '../../hooks/useApi'
import { ErrorBox, Loading } from '../Status'
import { btnPrimary, btnSecondary, Icon } from '../ui'
import Dialog from './Dialog'
import { linkCls, plural } from './format'

const fieldCls = 'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:bg-slate-50 disabled:text-slate-500'
const labelCls = 'block text-sm font-medium text-slate-700'
const MIN_Q = 3
const MAX_Q = 30

/** "New assignment" drawer. Creates a class assignment (POST /teacher/assignments) and opens its detail page. */
export default function NewAssignment({ open, onClose, defaultClassId }) {
  const labelId = useId()
  return (
    <Dialog open={open} onClose={onClose} title="New assignment" side labelId={labelId}>
      <AssignmentForm onClose={onClose} defaultClassId={defaultClassId} />
    </Dialog>
  )
}

// "YYYY-MM-DDTHH:mm" in local time, for the datetime-local min attribute.
function toLocalInput(ms) {
  const d = new Date(ms)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}
const isFuture = (local, now) => new Date(local).getTime() > now

function AssignmentForm({ onClose, defaultClassId }) {
  const navigate = useNavigate()
  const ids = { cls: useId(), ch: useId(), title: useId(), count: useId(), due: useId(), info: useId(), search: useId() }
  const classes = useApi('/teacher/classes')
  const subjects = useApi('/subjects')

  const [classPick, setClassPick] = useState(defaultClassId ? String(defaultClassId) : '')
  const [chapterPick, setChapterPick] = useState('')
  const [title, setTitle] = useState(null) // null = follow the chapter name
  const [mode, setMode] = useState('auto')
  const [count, setCount] = useState('10')
  const [topicIds, setTopicIds] = useState([])
  const [picked, setPicked] = useState([])
  const [search, setSearch] = useState('')
  const [due, setDue] = useState('')
  const [compulsory, setCompulsory] = useState(true)
  const [instructions, setInstructions] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tried, setTried] = useState(false)
  const [openedAt] = useState(() => Date.now())

  const classList = classes.data || []
  const cls = classList.find((c) => String(c.id) === classPick) || classList[0]
  const chapters = useMemo(() => (subjects.data || [])
    .filter((s) => cls && s.grade === cls.grade)
    .flatMap((s) => s.chapters.map((c) => ({ ...c, subject: s.name }))), [subjects.data, cls])
  const chapter = chapters.find((c) => String(c.id) === chapterPick) || chapters[0]

  const detail = useApi(chapter ? `/chapters/${chapter.id}` : null)
  const bank = useApi(chapter ? `/teacher/questions?chapter_id=${chapter.id}&status=approved` : null)
  // useApi keeps the previous chapter's data while the next one loads, so match on the chapter id.
  const topics = chapter && detail.data?.id === chapter.id ? detail.data.topics : []
  const questions = useMemo(() => (bank.data || []).filter((q) => q.chapter_id === chapter?.id), [bank.data, chapter])
  const bankReady = !!bank.data && (bank.data.length === 0 || bank.data[0].chapter_id === chapter?.id)

  const chosenTopics = topicIds.filter((id) => topics.some((t) => t.id === id))
  const chosenQs = picked.filter((id) => questions.some((q) => q.id === id))
  const pool = chosenTopics.length ? questions.filter((q) => chosenTopics.includes(q.topic_id)) : questions
  const titleValue = title ?? (chapter ? `Weekly test: ${chapter.title}` : '')
  const n = Number(count)

  // Field checks (shown after the first submit attempt).
  const problems = {}
  if (titleValue.trim().length < 3) problems.title = 'Enter a title of at least 3 characters.'
  if (mode === 'auto') {
    if (!Number.isInteger(n) || n < MIN_Q || n > MAX_Q) problems.count = `Choose between ${MIN_Q} and ${MAX_Q} questions.`
    else if (n > pool.length) problems.count = `Only ${plural(pool.length, 'approved question')} available${chosenTopics.length ? ' in these topics' : ''}.`
  } else if (chosenQs.length < MIN_Q || chosenQs.length > MAX_Q) {
    problems.picked = `Select between ${MIN_Q} and ${MAX_Q} questions.`
  }
  if (due && !isFuture(due, openedAt)) problems.due = 'The due date must be in the future.'
  const tooFew = bankReady && (mode === 'auto' ? pool.length < Math.max(MIN_Q, Number.isInteger(n) ? n : MIN_Q) : questions.length < MIN_Q)

  async function submit(e) {
    e.preventDefault()
    setTried(true)
    setError('')
    if (!cls || !chapter || Object.keys(problems).length) return
    if (due && !isFuture(due, Date.now())) return setError('The due date must be in the future.')
    const body = { class_id: cls.id, chapter_id: chapter.id, title: titleValue.trim(), compulsory }
    if (instructions.trim()) body.instructions = instructions.trim()
    if (due) body.due_at = new Date(due).toISOString()
    if (mode === 'auto') {
      body.count = n
      if (chosenTopics.length) body.topic_ids = chosenTopics
    } else {
      body.question_ids = chosenQs
    }
    setBusy(true)
    try {
      const res = await api('/teacher/assignments', { method: 'POST', body })
      onClose()
      navigate(`/teacher/assignments/${res.id}`)
    } catch (err) {
      setError(typeof err.message === 'string' && !err.message.startsWith('[object') ? err.message : 'Please check the form and try again.')
      setBusy(false)
    }
  }

  const toggle = (list, setList, id) => setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  const term = search.trim().toLowerCase()
  const shown = term ? questions.filter((q) => q.stem.toLowerCase().includes(term) || (q.topic || '').toLowerCase().includes(term)) : questions
  const fieldError = (key) => tried && problems[key] && <p className="mt-1.5 text-sm text-red-700">{problems[key]}</p>

  if (classes.loading || subjects.loading) return <div className="px-5"><Loading /></div>
  if (classes.error || subjects.error) return <div className="p-5"><ErrorBox message={classes.error || subjects.error} /></div>
  if (!classList.length) return <p className="p-5 text-sm text-slate-600">No class is assigned to you yet.</p>

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={ids.cls} className={labelCls}>Class</label>
            <select id={ids.cls} data-autofocus value={cls?.id ?? ''} onChange={(e) => { setClassPick(e.target.value); setChapterPick('') }} className={fieldCls}>
              {classList.map((c) => <option key={c.id} value={c.id}>Class {c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={ids.ch} className={labelCls}>Chapter</label>
            <select id={ids.ch} value={chapter?.id ?? ''} disabled={!chapters.length}
              onChange={(e) => { setChapterPick(e.target.value); setTopicIds([]); setPicked([]); setSearch('') }} className={fieldCls}>
              {!chapters.length && <option value="">No chapters for grade {cls?.grade}</option>}
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.subject} · {c.number}. {c.title}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor={ids.title} className={labelCls}>Title</label>
          <input id={ids.title} value={titleValue} maxLength={200} onChange={(e) => setTitle(e.target.value)}
            aria-invalid={tried && !!problems.title} className={`${fieldCls} aria-invalid:border-red-400`} />
          {fieldError('title')}
        </div>

        <fieldset>
          <legend className={labelCls}>Questions</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {[['auto', 'Auto-pick'], ['pick', 'Choose questions']].map(([v, label]) => (
              <label key={v} className={`cursor-pointer rounded-lg px-3 py-2 text-center text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${mode === v ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                <input type="radio" name="qmode" value={v} checked={mode === v} onChange={() => setMode(v)} className="sr-only" />
                {label}
              </label>
            ))}
          </div>

          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600" aria-live="polite">
            {bank.error ? <span className="text-red-700">{bank.error}</span>
              : !bankReady ? 'Checking the question bank…'
                : <span><b className="tabular-nums text-slate-900">{questions.length}</b> approved questions in this chapter</span>}
            {tooFew && <Link to={`/teacher/questions${chapter ? `?chapter=${chapter.id}` : ''}`} onClick={onClose} className={linkCls}>Need more questions? Open question bank</Link>}
          </p>

          {mode === 'auto' ? (
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor={ids.count} className={labelCls}>Number of questions</label>
                <input id={ids.count} type="number" inputMode="numeric" min={MIN_Q} max={MAX_Q} value={count}
                  onChange={(e) => setCount(e.target.value)} aria-invalid={tried && !!problems.count} className={`${fieldCls} max-w-32 aria-invalid:border-red-400`} />
                {fieldError('count')}
              </div>
              {topics.length > 0 && (
                <fieldset>
                  <legend className="text-sm font-medium text-slate-700">Topics <span className="font-normal text-slate-500">(optional, all by default)</span></legend>
                  <ul className="mt-2 space-y-1.5">
                    {topics.map((t) => {
                      const k = questions.filter((q) => q.topic_id === t.id).length
                      return (
                        <li key={t.id}>
                          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50/60">
                            <input type="checkbox" checked={chosenTopics.includes(t.id)} onChange={() => toggle(topicIds, setTopicIds, t.id)} className="h-4 w-4 accent-brand-600" />
                            <span className="min-w-0 flex-1 text-slate-800">{t.name}</span>
                            <span className="shrink-0 text-xs tabular-nums text-slate-500">{k}</span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                </fieldset>
              )}
            </div>
          ) : (
            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={ids.search} className="relative min-w-0 flex-1">
                  <span className="sr-only">Search questions</span>
                  <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input id={ids.search} type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search questions or topics"
                    className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
                </label>
                <p className={`text-sm font-semibold tabular-nums ${chosenQs.length > MAX_Q ? 'text-red-700' : 'text-slate-700'}`} aria-live="polite">{chosenQs.length} selected</p>
              </div>
              {fieldError('picked')}
              <ul className="mt-3 max-h-80 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-1.5">
                {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-500">{questions.length ? 'No questions match.' : 'No approved questions yet.'}</li>}
                {shown.map((q) => (
                  <li key={q.id}>
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-slate-50 has-[:checked]:bg-brand-50/70">
                      <input type="checkbox" checked={chosenQs.includes(q.id)} onChange={() => toggle(picked, setPicked, q.id)} className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-slate-900">{q.stem}</span>
                        <span className="mt-1 flex flex-wrap gap-1.5 text-xs">
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-600">{q.topic}</span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 capitalize text-slate-600">{q.difficulty}</span>
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={ids.due} className={labelCls}>Due <span className="font-normal text-slate-500">(optional)</span></label>
            <input id={ids.due} type="datetime-local" min={toLocalInput(openedAt)} value={due} onChange={(e) => setDue(e.target.value)}
              aria-invalid={tried && !!problems.due} aria-describedby={`${ids.due}-hint`} className={`${fieldCls} aria-invalid:border-red-400`} />
            {fieldError('due')}
            <p id={`${ids.due}-hint`} className="mt-1 text-xs text-slate-500">Submissions close at this time.</p>
          </div>
          <div className="flex items-end">
            <label className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
              <span className="text-sm font-medium text-slate-700">Compulsory</span>
              <input type="checkbox" role="switch" checked={compulsory} onChange={(e) => setCompulsory(e.target.checked)} className="peer sr-only" />
              <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
            </label>
          </div>
        </div>

        <div>
          <label htmlFor={ids.info} className={labelCls}>Instructions <span className="font-normal text-slate-500">(optional)</span></label>
          <textarea id={ids.info} rows={3} maxLength={1000} value={instructions} onChange={(e) => setInstructions(e.target.value)} className={fieldCls} />
        </div>
      </div>

      <footer className="shrink-0 space-y-3 border-t border-slate-200 bg-white px-5 py-4">
        {error && <ErrorBox message={error} />}
        {!error && tried && Object.keys(problems).length > 0 && <p className="text-sm text-red-700" role="alert">Check the highlighted fields.</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
          <button type="submit" disabled={busy || !chapter} className={btnPrimary}>{busy ? 'Creating…' : 'Create assignment'}</button>
        </div>
      </footer>
    </form>
  )
}
