import { useState } from 'react'
import * as api from '../../lib/api'
import { TEAM_SIZE_MAX, TEAM_SIZE_MIN } from '../../lib/teams'
import { adminErrorText } from '../../store/admin'
import { useApp } from '../../store/app'
import { ClassSelect } from './ClassSelect'

/** Default team size per class (saved in the Classes tab of the Sheet). */
export function ClassDefaults() {
  const { data, conn, sync } = useApp()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState('')
  const classes = (data?.classes ?? []).filter((c) => !c.archived)
  if (!classes.length) return null
  const current = classes.find((c) => c.name === picked) ?? classes[0]
  const size = current.defaultTeamSize ?? 4

  async function setSize(cls: string, size: number | null) {
    if (!conn) return
    setBusy(cls)
    setError(null)
    try {
      await api.saveClass(conn, cls, { defaultTeamSize: size })
      await sync()
    } catch (err) {
      setError(`${cls}: ${adminErrorText(err)}`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="card">
      <h2>Default team size</h2>
      <p className="muted small">The team size the setup screen starts with for each class. You can still change it before a game.</p>
      {error && <p className="error">{error}</p>}
      <ClassSelect classes={classes} value={current.name} onChange={setPicked} />
      <div className="size-row">
        <b>Team size</b>
        <div className="stepper">
          <button onClick={() => void setSize(current.name, Math.max(TEAM_SIZE_MIN, size - 1))} disabled={busy !== null || size <= TEAM_SIZE_MIN} aria-label={`${current.name} smaller teams`}>
            −
          </button>
          <span>
            <b>{size}</b>
            {current.defaultTeamSize == null && <span className="muted"> (default)</span>}
          </span>
          <button onClick={() => void setSize(current.name, Math.min(TEAM_SIZE_MAX, size + 1))} disabled={busy !== null || size >= TEAM_SIZE_MAX} aria-label={`${current.name} bigger teams`}>
            +
          </button>
        </div>
      </div>
    </section>
  )
}
