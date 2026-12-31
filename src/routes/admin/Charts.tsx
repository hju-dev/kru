import type { Bar } from '../../lib/stats'

/** Small single-color bar charts for the Overview. Every value is written on its bar, so nothing needs hovering. */
export function ColumnChart({ bars, label }: { bars: Bar[]; label: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value))
  return (
    <ul className="cols" aria-label={label}>
      {bars.map((b) => (
        <li key={b.label} title={`Week of ${b.label}: ${b.value} games`}>
          <span className="col-n">{b.value}</span>
          <span className="col-track">
            <i style={{ height: `${(b.value / max) * 100}%` }} />
          </span>
          <span className="col-l">{b.label}</span>
        </li>
      ))}
    </ul>
  )
}

export function RowChart({ bars, label }: { bars: Bar[]; label: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value))
  return (
    <ul className="rows" aria-label={label}>
      {bars.map((b) => (
        <li key={b.label} title={`${b.label}: ${b.value} games`}>
          <span className="row-l">{b.label}</span>
          <span className="row-track">
            <i style={{ width: `${(b.value / max) * 100}%` }} />
          </span>
          <span className="row-n">{b.value}</span>
        </li>
      ))}
    </ul>
  )
}
