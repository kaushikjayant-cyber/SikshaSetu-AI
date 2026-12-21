import { Icon } from '../ui'
import { dateGroupLabel, timeLabel } from './format'

function group(doubts) {
  const out = []
  for (const d of doubts) {
    const label = dateGroupLabel(d.created_at)
    const last = out[out.length - 1]
    if (last && last.label === label) last.items.push(d)
    else out.push({ label, items: [d] })
  }
  return out
}

// "My doubts" list: the student's own questions to the tutor, newest first, grouped by day.
export default function DoubtHistory({ doubts, loading, error, onOpen, subjectName, openIds = [], titleId }) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 py-3 pl-4 pr-12">
        <h2 id={titleId} className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Icon name="history" className="h-5 w-5 text-brand-600" />My doubts
          {doubts?.length > 0 && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">{doubts.length}</span>}
        </h2>
        {subjectName && <p className="mt-0.5 text-xs text-slate-500">{subjectName}</p>}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
        {loading && <p className="px-2 text-sm text-slate-500" role="status">Loading your doubts…</p>}
        {error && <p className="px-2 text-sm text-red-700" role="alert">{error}</p>}
        {!loading && !error && doubts?.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-slate-500">No doubts yet{subjectName ? ` in ${subjectName}` : ''}.</p>
        )}
        {group(doubts || []).map((g) => (
          <section key={g.label} className="mb-4" aria-label={g.label}>
            <h3 className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{g.label}</h3>
            <ul className="space-y-1">
              {g.items.map((d) => {
                const open = openIds.includes(d.id)
                return (
                  <li key={d.id}>
                    <button type="button" onClick={() => onOpen(d)}
                      className={`w-full rounded-xl px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${open ? 'bg-brand-50' : 'hover:bg-slate-100'}`}>
                      <span className="line-clamp-2 text-sm font-medium text-slate-900">{d.question}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span className="truncate">{d.chapter}</span>
                        <span aria-hidden="true">·</span>
                        <span>{timeLabel(d.created_at)}</span>
                        {d.grounded === false && (
                          <span className="rounded-full bg-amber-100 px-1.5 py-px font-semibold text-amber-900">Not found in notes</span>
                        )}
                        {d.helpful === true && <span className="inline-flex items-center gap-0.5 text-emerald-700"><Icon name="thumbUp" className="h-3 w-3" />Helpful</span>}
                        {d.helpful === false && <span className="inline-flex items-center gap-0.5 text-amber-800"><Icon name="thumbDown" className="h-3 w-3" />Not helpful</span>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
