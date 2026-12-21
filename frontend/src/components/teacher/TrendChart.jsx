import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { chartColor, chartColors, useTheme } from '../../theme'

// Weekly average quiz score per class. Weeks with no quiz attempts stay empty (a gap in the line), never invented.
// series = [{ key, name, color, points: [{label, week_start, avg_pct|null, attempts}] }]
export default function TrendChart({ series: input, height = 260 }) {
  const { dark } = useTheme()
  const ink = chartColors(dark)
  const series = input.map((s) => ({ ...s, color: chartColor(s.color, dark) }))
  const base = series[0]?.points || []
  const data = base.map((p, i) => {
    const row = { label: p.label, week_start: p.week_start }
    for (const s of series) {
      const pt = s.points[i]
      row[s.key] = pt?.avg_pct ?? null
      row[`n_${s.key}`] = pt?.attempts ?? 0
    }
    return row
  })
  const hasData = data.some((r) => series.some((s) => r[s.key] !== null))
  if (!hasData) return <p className="py-10 text-center text-sm text-slate-500">No quiz attempts in the last {base.length} weeks yet.</p>

  return (
    <>
      <div role="img" aria-label={`Line chart of weekly average quiz score for ${series.map((s) => s.name).join(', ')}. The same numbers are in the table below.`}>
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
            <CartesianGrid vertical={false} stroke={ink.grid} strokeDasharray="4 4" />
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: ink.tick }} axisLine={{ stroke: ink.axis }} tickLine={false} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12, fill: ink.tick }} axisLine={false} tickLine={false} />
            <Tooltip content={<TrendTooltip series={series} />} cursor={{ stroke: ink.axis, strokeDasharray: '3 3' }} />
            {series.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: ink.text }} />}
            {series.map((s) => (
              <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2.5}
                dot={{ r: 4, strokeWidth: 2, stroke: ink.dotRing, fill: s.color }} activeDot={{ r: 6, stroke: ink.dotRing, strokeWidth: 2 }}
                connectNulls={false} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer rounded text-xs font-semibold text-slate-600 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">Show as table</summary>
        <div className="relative mt-2 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-500">
              <tr><th scope="col" className="py-1 pr-3">Week of</th>{series.map((s) => <th key={s.key} scope="col" className="py-1 pr-3">{s.name}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((r) => (
                <tr key={r.week_start}>
                  <td className="py-1 pr-3">{r.label}</td>
                  {series.map((s) => (
                    <td key={s.key} className="py-1 pr-3 tabular-nums">{r[s.key] === null ? 'no quizzes' : `${r[s.key]}% (${r[`n_${s.key}`]} attempts)`}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}

function TrendTooltip({ active, payload, label, series }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-slate-900">Week of {label}</p>
      {series.map((s) => (
        <p key={s.key} className="flex items-center gap-2 text-slate-700">
          <span className="h-2 w-2 rounded-full" style={{ background: s.color }} aria-hidden="true" />
          {series.length > 1 && <span className="font-medium">{s.name}:</span>}
          {row[s.key] === null ? 'no quizzes' : <><b className="tabular-nums">{row[s.key]}%</b> <span className="text-slate-500">({row[`n_${s.key}`]} attempts)</span></>}
        </p>
      ))}
    </div>
  )
}
