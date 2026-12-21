import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox, Loading } from '../../components/Status'
import { btnSecondary, Icon } from '../../components/ui'
import AssignmentsPanel from '../../components/teacher/AssignmentsPanel'
import DoubtsPanel from '../../components/teacher/DoubtsPanel'
import GapsPanel from '../../components/teacher/GapsPanel'
import OverviewPanel from '../../components/teacher/OverviewPanel'
import StudentsPanel from '../../components/teacher/StudentsPanel'
import { Tabs } from '../../components/teacher/kit'
import { selectCls } from '../../components/teacher/format'
import { downloadClassReport } from '../../components/teacher/report'
import { useApi } from '../../hooks/useApi'

const TAB_IDS = ['overview', 'gaps', 'students', 'assignments', 'doubts']

// One class's workspace. The active tab lives in ?tab= so it survives reloads and can be linked to.
export default function ClassWorkspace() {
  const { classId } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = TAB_IDS.includes(params.get('tab')) ? params.get('tab') : 'overview'
  const [version, setVersion] = useState(0)
  const [csv, setCsv] = useState({ busy: false, error: '' })

  const classes = useApi('/teacher/classes')
  const res = useApi(`/teacher/classes/${classId}/overview`, version)
  // After switching class, ignore the previous class's data until the new one arrives.
  const stale = res.data && String(res.data.class.id) !== classId
  const ov = { error: res.error, loading: res.loading || stale, data: stale ? null : res.data }
  const current = classes.data?.find((c) => String(c.id) === classId)
  const name = current?.name || ov.data?.class.name || ''

  const setTab = (id) => setParams(id === 'overview' ? {} : { tab: id }, { replace: true })
  const refresh = () => setVersion((v) => v + 1)

  async function download() {
    setCsv({ busy: true, error: '' })
    try { await downloadClassReport(classId, name); setCsv({ busy: false, error: '' }) }
    catch (e) { setCsv({ busy: false, error: e.message }) }
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'home' },
    { id: 'gaps', label: 'Learning gaps', icon: 'radar', count: ov.data?.kpis.gap_topics },
    { id: 'students', label: 'Students', icon: 'users', count: ov.data?.kpis.students },
    { id: 'assignments', label: 'Assignments', icon: 'calendar' },
    { id: 'doubts', label: 'Doubts', icon: 'chat' },
  ]

  return (
    <Layout title={`Class ${name}`}>
      <nav aria-label="Breadcrumb" className="text-sm">
        <ol className="flex items-center gap-1.5 text-slate-500">
          <li><Link to="/teacher" className="hover:text-brand-700 hover:underline">Overview</Link></li>
          <li aria-hidden="true"><Icon name="chevron" className="h-3.5 w-3.5" /></li>
          <li><Link to="/teacher/classes" className="hover:text-brand-700 hover:underline">My classes</Link></li>
          <li aria-hidden="true"><Icon name="chevron" className="h-3.5 w-3.5" /></li>
          <li aria-current="page" className="font-semibold text-slate-800">Class {name}</li>
        </ol>
      </nav>

      <header className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="theme-light flex flex-wrap items-center justify-between gap-4 bg-linear-to-r from-brand-600 to-brand-700 px-5 py-5 text-white md:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 font-display text-lg font-bold ring-1 ring-white/30" aria-hidden="true">{name}</span>
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold md:text-3xl">Class {name}</h1>
              <p className="text-sm text-brand-100">
                {current ? `Grade ${current.grade}` : ''}{ov.data ? ` · ${ov.data.kpis.students} students · ${ov.data.subjects.map((s) => s.name).join(', ')}` : ''}
              </p>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {classes.data?.length > 1 && (
              <label className="flex min-w-0 flex-1 items-center gap-2 text-sm sm:flex-none">
                <span className="sr-only">Switch class</span>
                <select value={classId} onChange={(e) => navigate(`/teacher/classes/${e.target.value}${tab === 'overview' ? '' : `?tab=${tab}`}`)}
                  className={`${selectCls} w-full border-white/30 sm:w-auto`}>
                  {classes.data.map((c) => <option key={c.id} value={c.id}>Class {c.name}</option>)}
                </select>
              </label>
            )}
            <button type="button" onClick={download} disabled={!name || csv.busy} className={btnSecondary}>
              <Icon name="download" className="h-4 w-4" />{csv.busy ? 'Preparing…' : 'Report (CSV)'}
            </button>
          </div>
        </div>
        <div className="px-3 md:px-4">
          <Tabs tabs={tabs} value={tab} onChange={setTab} idPrefix="ws" label={`Class ${name} sections`} />
        </div>
      </header>

      {csv.error && <div className="mt-4"><ErrorBox message={csv.error} /></div>}

      <div role="tabpanel" id={`ws-panel-${tab}`} aria-labelledby={`ws-${tab}`} tabIndex={0} className="mt-6 focus:outline-none">
        {tab === 'doubts' && <DoubtsPanel key={classId} classId={classId} />}
        {tab === 'assignments' && <AssignmentsPanel key={classId} classId={classId} />}
        {tab !== 'doubts' && tab !== 'assignments' && (
          <>
            {ov.loading && <Loading />}
            {ov.error && <ErrorBox message={ov.error} />}
            {ov.data && tab === 'overview' && <OverviewPanel ov={ov.data} onTab={setTab} />}
            {ov.data && tab === 'gaps' && <GapsPanel key={classId} ov={ov.data} onChange={refresh} />}
            {ov.data && tab === 'students' && <StudentsPanel key={classId} ov={ov.data} />}
          </>
        )}
      </div>
    </Layout>
  )
}
