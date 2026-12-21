import { useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox, Loading } from '../../components/Status'
import { PageHeader } from '../../components/ui'
import ClassCard from '../../components/teacher/ClassCard'
import { EmptyState } from '../../components/teacher/kit'
import { classColor } from '../../components/teacher/format'
import { useApi } from '../../hooks/useApi'

// Grid of the teacher's classes with an optional grade filter (?grade=10). Data: GET /teacher/summary class cards.
export default function Classes() {
  const { data, error, loading } = useApi('/teacher/summary')
  const [params, setParams] = useSearchParams()
  const grade = params.get('grade') || ''
  const classes = data?.classes || []
  const grades = [...new Set(classes.map((c) => c.grade))].sort((a, b) => b - a)
  const shown = grade ? classes.filter((c) => String(c.grade) === grade) : classes

  const chip = (value, label, count) => {
    const active = grade === value
    return (
      <button key={value || 'all'} type="button" aria-pressed={active}
        onClick={() => setParams(value ? { grade: value } : {}, { replace: true })}
        className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 ring-inset focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${active ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-100'}`}>
        {label} <span className={`ml-1 tabular-nums ${active ? 'text-brand-100' : 'text-slate-500'}`}>{count}</span>
      </button>
    )
  }

  return (
    <Layout title="My classes">
      <div className="space-y-6">
        <PageHeader title="My classes" />

        {loading && <Loading />}
        {error && <ErrorBox message={error} />}
        {data && classes.length === 0 && <EmptyState icon="users" title="No class is assigned to you yet" />}

        {classes.length > 0 && (
          <>
            {grades.length > 1 && (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by grade">
                {chip('', 'All grades', classes.length)}
                {grades.map((g) => chip(String(g), `Grade ${g}`, classes.filter((c) => c.grade === g).length))}
              </div>
            )}
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shown.map((c) => (
                <li key={c.id}><ClassCard c={c} color={classColor(classes.indexOf(c))} rules={data.rules} /></li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Layout>
  )
}
