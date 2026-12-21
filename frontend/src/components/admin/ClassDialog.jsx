import { useId, useState } from 'react'
import { api } from '../../api/client'
import Dialog from '../teacher/Dialog'
import { btnPrimary, btnSecondary, Icon } from '../ui'
import { dangerBtn, fieldCls, labelCls } from './fields'

const GRADES = [9, 10, 11, 12]

// Add a class (cls = null) or edit one: rename, choose its teachers, remove it while it is empty.
export default function ClassDialog({ open, cls, teachers, onClose, onSaved }) {
  const labelId = useId()
  return (
    <Dialog open={open} onClose={onClose} side labelId={labelId} title={cls ? `Class ${cls.name}` : 'Add a class'}>
      {open && <ClassForm key={cls?.id ?? 'new'} cls={cls} teachers={teachers} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  )
}

function ClassForm({ cls, teachers, onClose, onSaved }) {
  const ids = { name: useId(), grade: useId() }
  const [name, setName] = useState(cls?.name ?? '')
  const [grade, setGrade] = useState(cls?.grade ?? 10)
  const [teacherIds, setTeacherIds] = useState(() => (cls?.teachers || []).map((t) => t.id))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const empty = cls && cls.students === 0 && cls.assignments === 0
  const toggle = (id) => setTeacherIds((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))

  async function run(fn) {
    setBusy(true)
    setError('')
    try {
      await fn()
      onSaved()
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const submit = (e) => {
    e.preventDefault()
    run(() => (cls
      ? api(`/admin/classes/${cls.id}`, { method: 'PATCH', body: { name: name.trim(), teacher_ids: teacherIds } })
      : api('/admin/classes', { method: 'POST', body: { name: name.trim(), grade: Number(grade) } })))
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <div className="grid grid-cols-[1fr_8rem] gap-3">
          <div>
            <label htmlFor={ids.name} className={labelCls}>Class name</label>
            <input id={ids.name} required maxLength={50} value={name} onChange={(e) => setName(e.target.value)}
              placeholder="e.g. 10-C" className={fieldCls} data-autofocus />
          </div>
          <div>
            <label htmlFor={ids.grade} className={labelCls}>Grade</label>
            <select id={ids.grade} value={grade} disabled={!!cls} onChange={(e) => setGrade(e.target.value)} className={fieldCls}>
              {GRADES.map((g) => <option key={g} value={g}>Class {g}</option>)}
            </select>
          </div>
        </div>
        {cls && <p className="-mt-2 text-xs text-slate-500">Subjects come from the grade: {cls.subjects.join(', ') || 'none yet'}.</p>}

        {cls && (
          <fieldset>
            <legend className={labelCls}>Teachers</legend>
            {teachers.length === 0 ? <p className="mt-1.5 text-sm text-slate-500">No teacher accounts yet.</p> : (
              <ul className="mt-1.5 divide-y divide-slate-100 rounded-xl border border-slate-200">
                {teachers.map((t) => (
                  <li key={t.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-slate-50">
                      <input type="checkbox" checked={teacherIds.includes(t.id)} onChange={() => toggle(t.id)}
                        className="h-4 w-4 rounded border-slate-300 accent-brand-600" />
                      <span className="min-w-0 flex-1 text-sm font-medium text-slate-900">{t.name}</span>
                      <span className="font-mono text-xs text-slate-500">{t.username}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        )}

        {cls && (
          <section className="space-y-2 border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900">Remove class</h3>
            {!empty ? (
              <p className="text-sm text-slate-600">
                Only an empty class can be removed. This one has {cls.students} student{cls.students === 1 ? '' : 's'}
                {cls.assignments ? ` and ${cls.assignments} assignment${cls.assignments === 1 ? '' : 's'}` : ''}.
              </p>
            ) : confirmRemove ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-slate-700">Remove Class {cls.name}?</span>
                <button type="button" disabled={busy} onClick={() => run(() => api(`/admin/classes/${cls.id}`, { method: 'DELETE' }))}
                  className={dangerBtn}>Yes, remove</button>
                <button type="button" onClick={() => setConfirmRemove(false)} className={btnSecondary}>Keep it</button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmRemove(true)} className={dangerBtn}>
                <Icon name="close" className="h-4 w-4" />Remove class
              </button>
            )}
          </section>
        )}

        {error && <p role="alert" className="rounded-lg bg-danger-container px-3 py-2 text-sm text-danger">{error}</p>}
      </div>
      <footer className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-4">
        <button type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
        <button type="submit" disabled={busy || !name.trim()} className={btnPrimary}>{busy ? 'Saving…' : cls ? 'Save changes' : 'Create class'}</button>
      </footer>
    </form>
  )
}
