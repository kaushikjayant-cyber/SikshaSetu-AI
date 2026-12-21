import { useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox, Loading } from '../../components/Status'
import { btnPrimary, Icon, PageHeader } from '../../components/ui'
import AssignmentList from '../../components/teacher/AssignmentList'
import NewAssignment from '../../components/teacher/NewAssignment'
import { EmptyState } from '../../components/teacher/kit'
import { useApi } from '../../hooks/useApi'

// All assignments across the teacher's classes. ?class= filters, ?new=1 opens the create drawer.
export default function Assignments() {
  const [params, setParams] = useSearchParams()
  const { data, error, loading } = useApi('/teacher/assignments')
  const classes = useApi('/teacher/classes')
  const classFilter = params.get('class') || ''
  const creating = params.get('new') === '1'

  const update = (changes) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }
  const openNew = () => update({ new: '1' })
  const items = data || []
  const shown = classFilter ? items.filter((a) => String(a.class_id) === classFilter) : items
  const classList = classes.data || []

  const newBtn = <button type="button" onClick={openNew} className={btnPrimary}><Icon name="plus" className="h-4 w-4" />New assignment</button>
  const chip = (value, label, count) => {
    const active = classFilter === value
    return (
      <button key={value || 'all'} type="button" aria-pressed={active} onClick={() => update({ class: value })}
        className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 ring-inset focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${active ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-100'}`}>
        {label} <span className={`ml-1 tabular-nums ${active ? 'text-brand-100' : 'text-slate-500'}`}>{count}</span>
      </button>
    )
  }

  return (
    <Layout title="Assignments">
      <div className="space-y-6">
        <PageHeader title="Assignments" subtitle="Quizzes set for a whole class." actions={newBtn} />

        {loading && <Loading />}
        {error && <ErrorBox message={error} />}

        {data && items.length === 0 && (
          <EmptyState icon="calendar" title="No assignments yet" action={newBtn}>Set a quiz for a class and track who has submitted.</EmptyState>
        )}

        {items.length > 0 && (
          <>
            {classList.length > 1 && (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by class">
                {chip('', 'All classes', items.length)}
                {classList.map((c) => chip(String(c.id), `Class ${c.name}`, items.filter((a) => a.class_id === c.id).length))}
              </div>
            )}
            {shown.length === 0
              ? <EmptyState icon="calendar" title="No assignments for this class" action={newBtn} />
              : <AssignmentList items={shown} />}
          </>
        )}
      </div>

      <NewAssignment open={creating} onClose={() => update({ new: '' })} defaultClassId={classFilter || undefined} />
    </Layout>
  )
}
