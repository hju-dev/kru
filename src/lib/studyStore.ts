import { createStore, del, get, set } from 'idb-keyval'

/** What the study page keeps on the student's own device. Nothing here is sent anywhere except the run scores. */
const store = createStore('kru-study', 'kv')

export interface RunSubmission {
  cls: string
  no: number
  nick: string
  runId: string
  score: number
  correct: number
  answered: number
  badges: string[]
}

export interface BoardRow {
  rank: number
  best: number
  mine: boolean
}
export interface Board {
  top: BoardRow[]
  mine: { rank: number; best: number; runs: number; badges: string[] } | null
  players: number
}

export interface StudyProfile {
  /** link code, "M32" */
  code: string
  no: number
  nick: string
  best: number
  runs: number
  badges: string[]
  /** ids of questions already asked */
  seen: number[]
  /** runs not yet saved to the Sheet (offline, or the Sheet was busy) */
  pending: RunSubmission[]
  board?: Board
}

export const studyStore = {
  getProfile: (code: string) => get<StudyProfile>(`profile:${code}`, store),
  setProfile: (p: StudyProfile) => set(`profile:${p.code}`, p, store),
  clearProfile: (code: string) => del(`profile:${code}`, store),
}
