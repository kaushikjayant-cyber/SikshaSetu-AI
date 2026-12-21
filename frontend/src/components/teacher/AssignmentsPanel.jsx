import { useState } from 'react'
import { ErrorBox, Loading } from '../Status'
import { btnPrimary, Icon } from '../ui'
import { useApi } from '../../hooks/useApi'
import AssignmentList from './AssignmentList'
import NewAssignment from './NewAssignment'
import { EmptyState } from './kit'
import { plural } from './format'

// Assignments tab of the class workspace (GET /teacher/assignments?class_id=).
export default function AssignmentsPanel({ classId }) {
  const [creating, setCreating] = useState(false)
  const { data, error, loading } = useApi(`/teacher/assignments?class_id=${classId}`)
  const newBtn = <button type="button" onClick={() => setCreating(true)} className={btnPrimary}><Icon name="plus" className="h-4 w-4" />New assignment</button>

  return (
    <section className="space-y-4" aria-label="Assignments">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600" aria-live="polite">{data ? plural(data.length, 'assignment') : ''}</p>
        {newBtn}
      </div>
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && (data.length === 0
        ? <EmptyState icon="calendar" title="No assignments for this class yet" />
        : <AssignmentList items={data} showClass={false} />)}
      <NewAssignment open={creating} onClose={() => setCreating(false)} defaultClassId={classId} />
    </section>
  )
}
