import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox, Loading } from '../../components/Status'
import { Icon, PageHeader } from '../../components/ui'
import GapsPanel from '../../components/teacher/GapsPanel'
import { EmptyState } from '../../components/teacher/kit'
import { linkCls } from '../../components/teacher/format'
import { useApi } from '../../hooks/useApi'

// Learning gaps for any of the teacher's classes. Same view as the class workspace's "Learning gaps" tab.
// The chosen class lives in ?class= so the page can be linked to.
export default function Gaps() {
  const classes = useApi('/teacher/classes')
  const [params, setParams] = useSearchParams()
  const [version, setVersion] = useState(0)
  const list = classes.data || []
  const picked = list.find((c) => String(c.id) === params.get('class'))
  const classId = (picked || list[0])?.id
  const ov = useApi(classId ? `/teacher/classes/${classId}/overview` : null, version)
  const showing = ov.data && ov.data.class.id === classId

  return (
    <Layout title="Learning gaps">
      <div className="space-y-6">
        <PageHeader
          title="Learning gaps"
          subtitle="Topic-level patterns from recent quiz answers."
          actions={classId && <Link to={`/teacher/classes/${classId}?tab=gaps`} className={`inline-flex items-center gap-1.5 ${linkCls}`}>Open class<Icon name="arrow" className="h-4 w-4" /></Link>}
        />

        {classes.loading && <Loading />}
        {classes.error && <ErrorBox message={classes.error} />}
        {classes.data?.length === 0 && <EmptyState icon="users" title="No class is assigned to you yet" />}

        {list.length > 1 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Choose a class">
            {list.map((c) => {
              const active = c.id === classId
              return (
                <button key={c.id} type="button" aria-pressed={active} onClick={() => setParams({ class: String(c.id) }, { replace: true })}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold ring-1 ring-inset focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${active ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-100'}`}>
                  Class {c.name} <span className={active ? 'text-brand-100' : 'text-slate-500'}>· Grade {c.grade}</span>
                </button>
              )
            })}
          </div>
        )}

        {ov.error && <ErrorBox message={ov.error} />}
        {classId && !showing && !ov.error && <Loading />}
        {showing && <GapsPanel key={classId} ov={ov.data} onChange={() => setVersion((v) => v + 1)} />}
      </div>
    </Layout>
  )
}
