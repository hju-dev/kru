import { useEffect, useState } from 'react'
import { ApiError, ping } from '../../lib/api'
import { loadPrefs, savePrefs, type Prefs } from '../../lib/prefs'
import { DEMO_URL } from '../../lib/demo'
import { requestPersistentStorage } from '../../lib/storage'
import { timeAgo } from '../../lib/time'
import { useApp } from '../../store/app'
import { ClassDefaults } from './ClassDefaults'
import { RecentTopics } from './RecentTopics'
import './Settings.css'

/** Shows the start and end of the URL only, so it's recognisable but not readable over a shoulder. */
function shortUrl(url: string) {
  if (url === DEMO_URL) return 'Demo mode (made-up students)'
  const id = url.match(/\/s\/([^/]+)\//)?.[1]
  return id ? `script.google.com/…/${id.slice(0, 6)}…${id.slice(-4)}/exec` : url
}

export function Settings() {
  const { conn, data, syncedAt, syncing, syncError, sync, signOut } = useApp()
  const [test, setTest] = useState<{ ok: boolean; msg: string } | null>(null)
  const [testing, setTesting] = useState(false)
  const [armed, setArmed] = useState(false)
  const [persisted, setPersisted] = useState<boolean | null>(null)

  useEffect(() => {
    void requestPersistentStorage().then(setPersisted)
  }, [])

  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(t)
  }, [armed])

  async function runTest() {
    if (!conn) return
    setTesting(true)
    setTest(null)
    try {
      await ping(conn)
      setTest({ ok: true, msg: 'Connected. The Sheet answered.' })
    } catch (err) {
      setTest({ ok: false, msg: err instanceof ApiError ? err.message : String(err) })
    } finally {
      setTesting(false)
    }
  }

  const students = data ? Object.values(data.rosters).reduce((n, r) => n + r.filter((s) => s.active).length, 0) : 0

  return (
    <main className="admin-page settings">
      <h1>Settings</h1>

      <div className="settings-grid">
        <section className="card">
          <h2>Google Sheet</h2>
          <dl>
            <dt>Script</dt>
            <dd className="mono">{conn ? shortUrl(conn.url) : '—'}</dd>
            <dt>Last synced</dt>
            <dd>{timeAgo(syncedAt)}</dd>
            <dt>Saved on this phone</dt>
            <dd>
              {data ? `${data.classes.length} classes · ${students} students · ${data.teamSets.length} team sets` : 'nothing yet'}
            </dd>
          </dl>
          {syncError && <p className="error">{syncError}</p>}
          {test && <p className={test.ok ? 'ok' : 'error'}>{test.msg}</p>}
          <div className="row">
            <button className="btn primary" onClick={() => void sync()} disabled={syncing}>
              {syncing ? 'Syncing…' : 'Sync now'}
            </button>
            <button className="btn" onClick={() => void runTest()} disabled={testing}>
              {testing ? 'Testing…' : 'Test connection'}
            </button>
            {data?.sheetUrl && (
              <a className="btn ghost" href={data.sheetUrl} target="_blank" rel="noreferrer">
                Open Sheet
              </a>
            )}
          </div>
        </section>

        <Outbox />

        <RosterCheck />

        <ClassDefaults />

        <RecentTopics />

        <DevicePrefs />

        <section className="card">
          <h2>This device</h2>
          <dl>
            <dt>Saved data protected</dt>
            <dd>
              {persisted == null ? '…' : persisted ? 'Yes' : 'Not guaranteed (your Sheet is the backup)'}
            </dd>
            <dt>App version</dt>
            <dd>{__APP_VERSION__}</dd>
          </dl>
          <div className="row">
            <button
              className="btn danger"
              onClick={() => (armed ? void signOut() : setArmed(true))}
            >
              {armed ? 'Tap again to sign out' : 'Sign out'}
            </button>
          </div>
          <p className="muted small">
            Signing out removes the key and saved rosters from this device. Results waiting to send are kept. Your Sheet
            is not changed.
          </p>
        </section>

        <section className="card tips">
          <h2>Tips for class</h2>
          <ul>
            <li>
              Open Kru from the <b>home-screen icon</b>, not Safari, so there's no address bar.
            </li>
            <li>
              Turn off <b>Portrait Orientation Lock</b> in Control Center so the app turns sideways.
            </li>
            <li>
              Set <b>Settings → Display &amp; Brightness → Auto-Lock → Never</b> during lessons, and keep a charger at
              the board.
            </li>
            <li>Chimes may be silent when the ring/silent switch is on silent.</li>
          </ul>
        </section>
      </div>
    </main>
  )
}

/** Per-device options: keep the screen on during games, when this term started, check for an update. */
function DevicePrefs() {
  const [prefs, setPrefs] = useState<Prefs | null>(null)
  const [checked, setChecked] = useState<string | null>(null)
  useEffect(() => void loadPrefs().then(setPrefs), [])
  if (!prefs) return null

  function change(p: Partial<Prefs>) {
    const next = { ...prefs!, ...p }
    setPrefs(next)
    void savePrefs(next)
  }

  async function checkUpdate() {
    setChecked('Checking…')
    try {
      const reg = await navigator.serviceWorker?.getRegistration()
      await reg?.update()
      setChecked(reg?.waiting || reg?.installing ? 'A new version is ready: tap Reload in the message at the bottom.' : 'You have the latest version.')
    } catch {
      setChecked('Couldn’t check right now (are you online?).')
    }
  }

  return (
    <section className="card">
      <h2>Options</h2>
      <label className="check-row">
        <input type="checkbox" checked={prefs.keepAwake} onChange={(e) => change({ keepAwake: e.target.checked })} />
        <span>
          Keep the screen awake during games
          <span className="muted small"> (if the screen still sleeps, set Auto-Lock to Never)</span>
        </span>
      </label>
      <div className="field">
        <label htmlFor="term">This term started on</label>
        <input id="term" type="date" value={prefs.termStart} onChange={(e) => e.target.value && change({ termStart: e.target.value })} />
        <span className="muted small">Used for “top students this term” on the Overview.</span>
      </div>
      <div className="row">
        <button className="btn" onClick={() => void checkUpdate()}>
          Check for update
        </button>
        <span className="muted small">Version {__APP_VERSION__}</span>
      </div>
      {checked && <p className="muted small">{checked}</p>}
    </section>
  )
}

/** Results saved on the phone that haven't reached the Sheet yet. */
export function Outbox() {
  const { outbox, sending, sendOutbox, removeFromOutbox } = useApp()
  const [armed, setArmed] = useState<string | null>(null)

  return (
    <section className="card">
      <h2>
        Outbox{' '}
        {outbox.length > 0 && (
          <span className="error">
            · {outbox.length} waiting to send
          </span>
        )}
      </h2>
      {outbox.length === 0 ? (
        <p className="muted">All results have reached your Sheet.</p>
      ) : (
        <>
          <ul className="outbox">
            {outbox.map((e) => (
              <li key={e.id}>
                <div>
                  <b>{e.label}</b>
                  <span className="muted small">
                    {e.payload.rows.length} students · tried {e.attempts}×{e.lastError ? ` · ${e.lastError}` : ''}
                  </span>
                </div>
                <button
                  className={`btn small ${armed === e.id ? 'danger' : 'ghost'}`}
                  onClick={() => (armed === e.id ? void removeFromOutbox(e.id) : setArmed(e.id))}
                >
                  {armed === e.id ? 'Delete for good?' : 'Delete'}
                </button>
              </li>
            ))}
          </ul>
          <div className="row">
            <button className="btn primary" onClick={() => void sendOutbox()} disabled={sending}>
              {sending ? 'Sending…' : 'Send now'}
            </button>
          </div>
          <p className="muted small">Kru retries by itself when the phone is back online and every minute while open.</p>
        </>
      )}
    </section>
  )
}

/** Rows in the Rosters tab that look wrong, so Henry can tidy the Sheet. Kru copes either way. */
function RosterCheck() {
  const stored = useApp((s) => s.data?.rosterIssues)
  const issues = stored ?? []
  if (issues.length === 0) return null
  return (
    <section className="card">
      <h2>Roster check</h2>
      <p className="muted small">Kru handles these, but you may want to tidy the Rosters tab in your Sheet:</p>
      <ul className="issues">
        {issues.map((i) => (
          <li key={`${i.class}-${i.kind}-${i.no}`}>
            <b>{i.class}</b> No. {i.no}:{' '}
            {i.kind === 'duplicate-row'
              ? `“${i.nicks[0]}” is typed twice. Kru treats it as one student; you can delete the extra row.`
              : `${i.nicks.map((n) => `“${n}”`).join(' and ')} share this number. Kru keeps them separate; give one a different number if that's a typo.`}
          </li>
        ))}
      </ul>
    </section>
  )
}
