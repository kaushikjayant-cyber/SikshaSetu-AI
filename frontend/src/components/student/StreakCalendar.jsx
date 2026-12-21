import { useMemo, useRef, useState } from 'react'

// Coloured-block activity calendar (one column per week, Monday at the top), like code-hosting sites.
// A day's shade comes from quiz answers + doubts asked that day. Colours live in index.css (--heat-0…4)
// so they also work in dark mode.

const DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', '']
const LEVELS = [
  { min: 0, label: 'No activity' },
  { min: 1, label: '1–4' },
  { min: 5, label: '5–9' },
  { min: 10, label: '10–19' },
  { min: 20, label: '20 or more' },
]

function level(n) {
  let l = 0
  LEVELS.forEach((x, i) => { if (n >= x.min) l = i })
  return l
}

const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'short' })
const parse = (iso) => new Date(`${iso}T00:00:00`)

function describe(d) {
  if (!d.answers && !d.doubts) return 'No activity'
  const parts = []
  if (d.answers) parts.push(`${d.answers} quiz answer${d.answers === 1 ? '' : 's'}`)
  if (d.doubts) parts.push(`${d.doubts} doubt${d.doubts === 1 ? '' : 's'}`)
  return parts.join(' · ')
}

export default function StreakCalendar({ activity }) {
  const [hover, setHover] = useState(null)
  const wrapRef = useRef(null)
  const days = activity.calendar
  const today = days[days.length - 1]?.date

  const { weeks, months } = useMemo(() => {
    const weeks = []
    for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7))
    // A month label sits above the first week that contains the 1st of that month (and the first column).
    const months = []
    weeks.forEach((w, i) => {
      const first = w.find((d) => parse(d.date).getDate() === 1)
      if (i === 0 || first) {
        const name = monthFmt.format(parse((first || w[0]).date))
        if (!months.length || i - months[months.length - 1].col >= 3) months.push({ col: i, name })
        else if (first) months[months.length - 1] = { col: i, name }
      }
    })
    return { weeks, months }
  }, [days])

  function show(e, d) {
    const cell = e.currentTarget.getBoundingClientRect()
    const box = wrapRef.current.getBoundingClientRect()
    setHover({ d, x: cell.left - box.left + cell.width / 2, y: cell.top - box.top })
  }

  const active = days.filter((d) => d.answers || d.doubts)
  const grid = { gridTemplateColumns: `auto repeat(${weeks.length}, minmax(0, 1fr))`, gridTemplateRows: 'auto repeat(7, auto)' }
  const monthAt = Object.fromEntries(months.map((m) => [m.col, m.name]))

  return (
    <div>
      <dl className="mb-4 grid grid-cols-3 gap-3">
        {[
          ['Current streak', activity.streak_days],
          ['Longest streak', activity.longest_streak],
          ['Active days', activity.active_days_in_calendar],
        ].map(([label, n]) => (
          <div key={label} className="rounded-xl bg-slate-50 px-3 py-2.5">
            <dt className="text-xs font-medium text-slate-500">{label}</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
              {n}<span className="ml-1 text-xs font-medium text-slate-500">{label === 'Active days' ? `of ${days.length}` : n === 1 ? 'day' : 'days'}</span>
            </dd>
          </div>
        ))}
      </dl>

      <div ref={wrapRef} className="relative" onMouseLeave={() => setHover(null)} aria-hidden="true">
        {/* One grid, filled column by column: a label column, then per week a month label + 7 days. */}
        <div className="grid grid-flow-col gap-[3px]" style={grid}>
          <span />
          {DAY_LABELS.map((l, i) => <span key={i} className="flex items-center pr-1.5 text-[10px] leading-none text-slate-500">{l}</span>)}
          {weeks.map((w, wi) => [
            <span key={`m${wi}`} className="h-3.5 overflow-visible whitespace-nowrap text-[10px] leading-none text-slate-500">{monthAt[wi] || ''}</span>,
            ...w.map((d) => (
              <span key={d.date} onMouseEnter={(e) => show(e, d)}
                className={`aspect-square rounded-[3px] ${d.date === today ? 'ring-1 ring-slate-500 ring-offset-1 ring-offset-white' : ''}`}
                style={{ background: `var(--heat-${level(d.answers + d.doubts)})` }} />
            )),
          ])}
        </div>

        {hover && (
          <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-slate-50 shadow-lg"
            style={{ left: hover.x, top: hover.y - 6 }}>
            <b className="font-semibold">{dayFmt.format(parse(hover.d.date))}</b> · {describe(hover.d)}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>Quiz answers + doubts asked per day</span>
        <span className="flex items-center gap-1" aria-hidden="true">
          Less
          {LEVELS.map((l, i) => <span key={i} title={l.label} className="h-3 w-3 rounded-[3px]" style={{ background: `var(--heat-${i})` }} />)}
          More
        </span>
      </div>

      <table className="sr-only">
        <caption>Active study days in the last {weeks.length} weeks: {active.length}</caption>
        <thead><tr><th>Date</th><th>Quiz answers</th><th>Doubts</th></tr></thead>
        <tbody>{active.map((d) => <tr key={d.date}><td>{dayFmt.format(parse(d.date))}</td><td>{d.answers}</td><td>{d.doubts}</td></tr>)}</tbody>
      </table>
    </div>
  )
}
