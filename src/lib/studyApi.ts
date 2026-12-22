import type { Board, RunSubmission } from './studyStore'

/**
 * The public study calls. They carry no secret key: the Sheet's script checks the class, number and nickname
 * against the roster. The script address comes from the build (VITE_STUDY_URL) and is never in the repo.
 * Without it the page still works, but scores stay on the device and there is no leaderboard.
 */
const URL_ = (import.meta.env.VITE_STUDY_URL as string | undefined)?.trim() || ''
const TIMEOUT_MS = 20_000

export const studyConnected = URL_.startsWith('https://script.google.com/')

export type StudyError = 'no-match' | 'too-fast' | 'bad-run' | 'offline' | 'unknown'

export type StudyReply = { ok: true; nick?: string; board?: Board; duplicate?: boolean } | { ok: false; error: StudyError }

async function call(action: string, body: Record<string, unknown>): Promise<StudyReply> {
  if (!studyConnected) return { ok: false, error: 'offline' }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(URL_, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, action }),
      redirect: 'follow',
      signal: ctrl.signal,
    })
    const data = (await res.json()) as { ok?: boolean; error?: string }
    if (data.ok) return data as StudyReply
    const e = data.error
    return { ok: false, error: e === 'no-match' || e === 'too-fast' || e === 'bad-run' ? e : 'unknown' }
  } catch {
    return { ok: false, error: 'offline' }
  } finally {
    clearTimeout(timer)
  }
}

export const studyApi = {
  join: (cls: string, no: number, nick: string) => call('studyJoin', { cls, no, nick }),
  board: (cls: string, no: number, nick: string) => call('studyBoard', { cls, no, nick }),
  submit: (run: RunSubmission) => call('studySubmit', { ...run }),
}
