import { useId, useState } from 'react'
import { api } from '../../api/client'
import Dialog from '../teacher/Dialog'
import { btnPrimary, btnSecondary, Icon } from '../ui'
import { classLabel, dangerBtn, fieldCls, labelCls, MIN_PASSWORD, newPassword, ROLE_LABEL, suggestUsername } from './fields'

function ClassChecks({ classes, value, onChange, legend }) {
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  return (
    <fieldset>
      <legend className={labelCls}>{legend}</legend>
      {classes.length === 0 ? <p className="mt-1.5 text-sm text-slate-500">No classes yet. Add one on the Classes tab.</p> : (
        <div className="mt-1.5 flex flex-wrap gap-2">
          {classes.map((c) => {
            const on = value.includes(c.id)
            return (
              <label key={c.id} className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${
                on ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                <input type="checkbox" checked={on} onChange={() => toggle(c.id)} className="sr-only" />
                {on && <Icon name="check" className="h-4 w-4" />}{classLabel(c)}
              </label>
            )
          })}
        </div>
      )}
    </fieldset>
  )
}

function PasswordField({ id, value, onChange }) {
  return (
    <div>
      <label htmlFor={id} className={labelCls}>Password</label>
      <div className="mt-1.5 flex gap-2">
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="new-password" spellCheck={false}
          className={`${fieldCls} mt-0 font-mono`} />
        <button type="button" onClick={() => onChange(newPassword())} className={`${btnSecondary} shrink-0`}>New</button>
      </div>
      <p className="mt-1 text-xs text-slate-500">At least {MIN_PASSWORD} characters. Share it with the person privately.</p>
    </div>
  )
}

function Credentials({ username, password }) {
  const [copied, setCopied] = useState(false)
  const text = `Username: ${username}\nPassword: ${password}`
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-500">Username</dt><dd className="font-mono font-semibold text-slate-900">{username}</dd>
        <dt className="text-slate-500">Password</dt><dd className="font-mono font-semibold text-slate-900">{password}</dd>
      </dl>
      <button type="button" className={`${btnSecondary} mt-3`}
        onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})}>
        <Icon name={copied ? 'check' : 'file'} className="h-4 w-4" />{copied ? 'Copied' : 'Copy sign-in details'}
      </button>
    </div>
  )
}

// Add a person (person = null) or edit one. Calls onSaved() after every change so the lists refresh.
export default function PersonDialog({ open, person, classes, meId, onClose, onSaved }) {
  const labelId = useId()
  return (
    <Dialog open={open} onClose={onClose} side labelId={labelId} title={person ? person.name : 'Add a person'}>
      {open && (person
        ? <EditPerson key={person.id} person={person} classes={classes} meId={meId} onSaved={onSaved} onClose={onClose} />
        : <AddPerson classes={classes} onSaved={onSaved} onClose={onClose} />)}
    </Dialog>
  )
}

function AddPerson({ classes, onSaved, onClose }) {
  const ids = { name: useId(), username: useId(), cls: useId(), pw: useId() }
  const [role, setRole] = useState('student')
  const [name, setName] = useState('')
  const [username, setUsername] = useState(null) // null = follow the name
  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [classIds, setClassIds] = useState([])
  const [password, setPassword] = useState(() => newPassword())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState(null)
  const uname = username ?? suggestUsername(name)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const u = await api('/admin/users', { method: 'POST', body: {
        name, username: uname, role, password,
        class_id: role === 'student' ? Number(classId) || null : null,
        class_ids: role === 'teacher' ? classIds : [],
      } })
      setCreated({ ...u, password })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function another() {
    setCreated(null); setName(''); setUsername(null); setPassword(newPassword()); setClassIds([])
  }

  if (created) {
    return (
      <div className="space-y-4 overflow-y-auto p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-success"><Icon name="check" className="h-4 w-4" />
          {ROLE_LABEL[created.role]} account created for {created.name}{created.class_name ? ` (Class ${created.class_name})` : ''}.
        </p>
        <Credentials username={created.username} password={created.password} />
        <p className="text-sm text-slate-600">The password is not shown again. It can be reset from this page at any time.</p>
        <div className="flex gap-2">
          <button type="button" onClick={another} className={btnPrimary}><Icon name="plus" className="h-4 w-4" />Add another</button>
          <button type="button" onClick={onClose} className={btnSecondary}>Done</button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <fieldset>
          <legend className={labelCls}>Role</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {Object.entries(ROLE_LABEL).map(([value, label]) => (
              <label key={value} className={`cursor-pointer rounded-lg px-3 py-1.5 text-center text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${
                role === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} className="sr-only" />
                {label}
              </label>
            ))}
          </div>
          {role === 'admin' && <p className="mt-1.5 text-xs text-slate-500">Admins see every class and can manage people and classes.</p>}
        </fieldset>
        <div>
          <label htmlFor={ids.name} className={labelCls}>Full name</label>
          <input id={ids.name} required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={fieldCls} data-autofocus />
        </div>
        <div>
          <label htmlFor={ids.username} className={labelCls}>Username</label>
          <input id={ids.username} required maxLength={40} value={uname} spellCheck={false} autoCapitalize="none"
            onChange={(e) => setUsername(e.target.value.toLowerCase())} className={`${fieldCls} font-mono`} />
          <p className="mt-1 text-xs text-slate-500">Lowercase letters, numbers, dot, dash or underscore.</p>
        </div>
        {role === 'student' && (
          <div>
            <label htmlFor={ids.cls} className={labelCls}>Class</label>
            <select id={ids.cls} required value={classId} onChange={(e) => setClassId(e.target.value)} className={fieldCls}>
              {classes.map((c) => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}
            </select>
          </div>
        )}
        {role === 'teacher' && <ClassChecks classes={classes} value={classIds} onChange={setClassIds} legend="Classes they teach" />}
        <PasswordField id={ids.pw} value={password} onChange={setPassword} />
        {error && <p role="alert" className="rounded-lg bg-danger-container px-3 py-2 text-sm text-danger">{error}</p>}
      </div>
      <footer className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-4">
        <button type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
        <button type="submit" disabled={busy || !name.trim() || password.length < MIN_PASSWORD} className={btnPrimary}>
          {busy ? 'Creating…' : 'Create account'}
        </button>
      </footer>
    </form>
  )
}

function EditPerson({ person, classes, meId, onSaved, onClose }) {
  const ids = { name: useId(), cls: useId(), pw: useId() }
  const [name, setName] = useState(person.name)
  const [classId, setClassId] = useState(person.class_id ?? '')
  const [classIds, setClassIds] = useState(person.class_ids)
  const [active, setActive] = useState(person.is_active)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState(null) // { ok, text }
  const self = person.id === meId
  const changed = name.trim() !== person.name
    || (person.role === 'student' && Number(classId) !== person.class_id)
    || (person.role === 'teacher' && [...classIds].sort().join() !== [...person.class_ids].sort().join())

  async function run(kind, fn, okText) {
    setBusy(kind)
    setMsg(null)
    try {
      await fn()
      setMsg({ ok: true, text: okText })
      onSaved()
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy('')
    }
  }

  const save = (e) => {
    e.preventDefault()
    const body = { name: name.trim() }
    if (person.role === 'student') body.class_id = Number(classId)
    if (person.role === 'teacher') body.class_ids = classIds
    run('save', () => api(`/admin/users/${person.id}`, { method: 'PATCH', body }), 'Changes saved.')
  }
  const switchAccount = () => run('active', async () => {
    await api(`/admin/users/${person.id}`, { method: 'PATCH', body: { is_active: !active } })
    setActive(!active)
  }, active ? `${person.name} can no longer sign in.` : `${person.name} can sign in again.`)
  const setPw = () => run('pw', () => api(`/admin/users/${person.id}/password`, { method: 'POST', body: { password } }),
    `New password set. Share it with ${person.name} privately.`)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-6 overflow-y-auto p-5">
        <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <span className="font-mono text-slate-900">{person.username}</span>·<span>{ROLE_LABEL[person.role]}</span>
          {person.is_demo && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium">Synthetic demo account</span>}
        </p>

        <form onSubmit={save} className="space-y-4">
          <div>
            <label htmlFor={ids.name} className={labelCls}>Full name</label>
            <input id={ids.name} required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={fieldCls} />
          </div>
          {person.role === 'student' && (
            <div>
              <label htmlFor={ids.cls} className={labelCls}>Class</label>
              <select id={ids.cls} value={classId} onChange={(e) => setClassId(e.target.value)} className={fieldCls}>
                {classes.map((c) => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}
              </select>
              <p className="mt-1 text-xs text-slate-500">Past quiz results move with the student.</p>
            </div>
          )}
          {person.role === 'teacher' && <ClassChecks classes={classes} value={classIds} onChange={setClassIds} legend="Classes they teach" />}
          {person.role === 'admin' && <p className="text-sm text-slate-600">Admins see every class.</p>}
          <button type="submit" disabled={!changed || !name.trim() || !!busy} className={btnPrimary}>{busy === 'save' ? 'Saving…' : 'Save changes'}</button>
        </form>

        <section className="space-y-3 border-t border-slate-200 pt-5" aria-labelledby={`${ids.pw}-h`}>
          <h3 id={`${ids.pw}-h`} className="text-sm font-semibold text-slate-900">Reset password</h3>
          <PasswordField id={ids.pw} value={password} onChange={setPassword} />
          <button type="button" onClick={setPw} disabled={password.length < MIN_PASSWORD || !!busy} className={btnSecondary}>
            {busy === 'pw' ? 'Setting…' : 'Set new password'}
          </button>
        </section>

        <section className="space-y-3 border-t border-slate-200 pt-5" aria-labelledby={`${ids.name}-acc`}>
          <h3 id={`${ids.name}-acc`} className="text-sm font-semibold text-slate-900">Account</h3>
          <p className="text-sm text-slate-600">
            {active
              ? 'Switching off stops this person signing in and hides them from class lists. Their quiz results and doubts are kept.'
              : 'This account is switched off. Switch it on to let this person sign in again.'}
          </p>
          {self
            ? <p className="text-sm text-slate-500">You cannot switch off your own account.</p>
            : (
              <button type="button" onClick={switchAccount} disabled={!!busy}
                className={active ? dangerBtn : btnPrimary}>
                {busy === 'active' ? 'Saving…' : active ? 'Switch off account' : 'Switch on account'}
              </button>
            )}
        </section>
      </div>
      {/* Result of the last action, in the footer so it is visible wherever the panel is scrolled. */}
      <footer className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 px-5 py-4">
        <p role="status" className={`min-w-0 flex-1 text-sm font-medium ${msg?.ok ? 'text-success' : 'text-danger'}`}>{msg?.text}</p>
        <button type="button" onClick={onClose} className={btnSecondary}>Close</button>
      </footer>
    </div>
  )
}
