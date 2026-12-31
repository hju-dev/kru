interface Option {
  name: string
  archived?: boolean
}

/** The class dropdown used across the dashboard, grouped by year (M.1, M.2, M.3). */
export function ClassSelect({ classes, value, onChange, label = 'Class', all }: { classes: Option[]; value: string; onChange: (name: string) => void; label?: string; all?: string }) {
  const groups = new Map<string, Option[]>()
  for (const c of classes) {
    const year = c.name.match(/^\s*M\.?\s*(\d)/i)?.[1]
    const key = year ? `M.${year}` : 'Other'
    groups.set(key, [...(groups.get(key) ?? []), c])
  }
  return (
    <label className="class-select">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {all && <option value="">{all}</option>}
        {[...groups].sort(([a], [b]) => a.localeCompare(b)).map(([year, list]) => (
          <optgroup key={year} label={year}>
            {list.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
                {c.archived ? ' (archived)' : ''}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}
