import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox, Loading } from '../../components/Status'
import { btnPrimary, btnSecondary, Icon, PageHeader } from '../../components/ui'
import { KpiCard, Pill, Tabs } from '../../components/teacher/kit'
import { selectCls } from '../../components/teacher/format'
import { useAuth } from '../../auth/AuthContext'
import { useApi } from '../../hooks/useApi'
import { forgetClasses } from '../../components/classCache'
import PersonDialog from '../../components/admin/PersonDialog'
import ClassDialog from '../../components/admin/ClassDialog'
import { ROLE_LABEL } from '../../components/admin/fields'

const ROLE_FILTERS = [['all', 'Everyone'], ['student', 'Students'], ['teacher', 'Teachers'], ['admin', 'Admins']]
const ROLE_TONE = { student: 'neutral', teacher: 'accent', admin: 'brand' }

function teachesLabel(u, classById) {
  if (u.role === 'admin') return <span className="text-slate-500">All classes</span>
  if (u.role === 'student') return u.class_name ? `Class ${u.class_name}` : <span className="text-slate-500">No class</span>
  if (!u.class_ids.length) return <span className="font-medium text-warning">No class yet</span>
  return u.class_ids.map((id) => classById[id]?.name).filter(Boolean).join(', ')
}

function People({ users, classes, onOpen }) {
  const [role, setRole] = useState('all')
  const [classId, setClassId] = useState('')
  const [query, setQuery] = useState('')
  const [showOff, setShowOff] = useState(false)
  const classById = useMemo(() => Object.fromEntries(classes.map((c) => [c.id, c])), [classes])
  const counts = useMemo(() => {
    const c = { all: 0, student: 0, teacher: 0, admin: 0 }
    users.forEach((u) => { if (u.is_active || showOff) { c.all++; c[u.role]++ } })
    return c
  }, [users, showOff])

  const q = query.trim().toLowerCase()
  const shown = users.filter((u) => (u.is_active || showOff)
    && (role === 'all' || u.role === role)
    && (!classId || u.class_id === Number(classId) || u.class_ids.includes(Number(classId)))
    && (!q || u.name.toLowerCase().includes(q) || u.username.includes(q)))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Show role">
          {ROLE_FILTERS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={role === value} onClick={() => setRole(value)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                role === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
              {label} <span className="ml-0.5 text-xs tabular-nums text-slate-500">{counts[value]}</span>
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="admin-class-filter">Class</label>
        <select id="admin-class-filter" value={classId} onChange={(e) => setClassId(e.target.value)} className={selectCls}>
          <option value="">All classes</option>
          {classes.map((c) => <option key={c.id} value={c.id}>Class {c.name}</option>)}
        </select>
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <label className="sr-only" htmlFor="admin-search">Search by name or username</label>
          <input id="admin-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or username"
            className={`${selectCls} w-full pl-9`} />
        </div>
        <label className="ml-auto inline-flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={showOff} onChange={(e) => setShowOff(e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-brand-600" />
          Show switched-off
        </label>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Name</th>
                <th scope="col" className="px-4 py-3">Role</th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">Class</th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">Status</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((u) => (
                <tr key={u.id} className={u.is_active ? '' : 'opacity-60'}>
                  <td className="px-4 py-3">
                    <span className="block font-medium text-slate-900">{u.name}</span>
                    <span className="font-mono text-xs text-slate-500">{u.username}</span>
                  </td>
                  <td className="px-4 py-3"><Pill tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Pill></td>
                  <td className="hidden px-4 py-3 text-slate-700 sm:table-cell">{teachesLabel(u, classById)}</td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    {u.is_active ? <Pill tone="green">Active</Pill> : <Pill tone="neutral">Switched off</Pill>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => onOpen(u.id)} className={`${btnSecondary} min-h-8 px-3 py-1`} aria-label={`Manage ${u.name}`}>
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shown.length === 0 && <p className="px-4 py-10 text-center text-sm text-slate-500">No one matches these filters.</p>}
      </div>
    </div>
  )
}

function Classes({ classes, onOpen }) {
  if (!classes.length) return <p className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">No classes yet.</p>
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {classes.map((c) => (
        <li key={c.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">Class {c.name}</h3>
              <p className="text-sm text-slate-600">Grade {c.grade} · {c.students} student{c.students === 1 ? '' : 's'}</p>
            </div>
            <button type="button" onClick={() => onOpen(c.id)} className={`${btnSecondary} min-h-8 px-3 py-1`} aria-label={`Manage Class ${c.name}`}>Manage</button>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex gap-2"><dt className="w-20 shrink-0 text-slate-500">Teachers</dt>
              <dd className="min-w-0 text-slate-800">{c.teachers.length ? c.teachers.map((t) => t.name).join(', ') : <span className="font-medium text-warning">None yet</span>}</dd></div>
            <div className="flex gap-2"><dt className="w-20 shrink-0 text-slate-500">Subjects</dt>
              <dd className="min-w-0 text-slate-800">{c.subjects.join(', ') || <span className="text-slate-500">None for this grade yet</span>}</dd></div>
            <div className="flex gap-2"><dt className="w-20 shrink-0 text-slate-500">Assigned</dt>
              <dd className="text-slate-800">{c.assignments} assignment{c.assignments === 1 ? '' : 's'}</dd></div>
          </dl>
        </li>
      ))}
    </ul>
  )
}

export default function Admin() {
  const { user } = useAuth()
  const [version, setVersion] = useState(0)
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'classes' ? 'classes' : 'people'
  const [dialog, setDialog] = useState(null) // { kind: 'person' | 'class', id: number | null }
  const overview = useApi('/admin/overview', version)
  const users = useApi('/admin/users', version)
  const classes = useApi('/admin/classes', version)

  const refresh = () => { forgetClasses(); setVersion((v) => v + 1) }
  const close = () => setDialog(null)
  const classList = classes.data || []
  const userList = users.data || []
  const person = dialog?.kind === 'person' && dialog.id ? userList.find((u) => u.id === dialog.id) : null
  const cls = dialog?.kind === 'class' && dialog.id ? classList.find((c) => c.id === dialog.id) : null
  const teachers = userList.filter((u) => u.role === 'teacher' && u.is_active)
  const ov = overview.data
  const error = overview.error || users.error || classes.error

  return (
    <Layout>
      <PageHeader title="School admin" subtitle="People, classes and who teaches which class."
        actions={(
          <>
            <button type="button" onClick={() => setDialog({ kind: 'class', id: null })} className={btnSecondary}><Icon name="plus" className="h-4 w-4" />Add class</button>
            <button type="button" onClick={() => setDialog({ kind: 'person', id: null })} className={btnPrimary} disabled={!classes.data}><Icon name="plus" className="h-4 w-4" />Add person</button>
          </>
        )} />

      {error && <div className="mb-6"><ErrorBox message={error} /></div>}

      <section aria-label="School in numbers" className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Students" icon="users" value={ov ? ov.students : '–'} hint="Active accounts" />
        <KpiCard label="Teachers" icon="school" tone="accent" value={ov ? ov.teachers : '–'}
          hint={ov ? (ov.teachers_without_class ? `${ov.teachers_without_class} without a class` : 'All have a class') : ' '} />
        <KpiCard label="Classes" icon="layers" value={ov ? ov.classes : '–'} hint={ov ? `${ov.admins} admin${ov.admins === 1 ? '' : 's'}` : ' '} />
        <KpiCard label="Switched off" icon="lock" tone="neutral" value={ov ? ov.inactive : '–'} hint="Cannot sign in; data kept" />
      </section>

      <Tabs idPrefix="admin" label="Admin sections" value={tab} onChange={(t) => setParams(t === 'classes' ? { tab: 'classes' } : {}, { replace: true })}
        tabs={[{ id: 'people', label: 'People', icon: 'users', count: ov ? ov.students + ov.teachers + ov.admins : null },
          { id: 'classes', label: 'Classes', icon: 'layers', count: ov?.classes ?? null }]} />

      <div role="tabpanel" id={`admin-panel-${tab}`} aria-labelledby={`admin-${tab}`} className="pt-5">
        {(users.loading || classes.loading) && !users.data ? <Loading /> : tab === 'people'
          ? <People users={userList} classes={classList} onOpen={(id) => setDialog({ kind: 'person', id })} />
          : <Classes classes={classList} onOpen={(id) => setDialog({ kind: 'class', id })} />}
      </div>

      <PersonDialog open={dialog?.kind === 'person'} person={person} classes={classList} meId={user.id} onClose={close} onSaved={refresh} />
      <ClassDialog open={dialog?.kind === 'class'} cls={cls} teachers={teachers} onClose={close} onSaved={refresh} />
    </Layout>
  )
}
