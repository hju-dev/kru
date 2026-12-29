import { createStore, del, entries, get, set } from 'idb-keyval'
import type { Bootstrap, Connection } from '../types'
import type { OutboxEntry } from './outbox'
import type { Session } from './session'

/**
 * Everything Kru keeps on the phone lives in one IndexedDB database.
 * The Google Sheet is the backup; this is the offline copy.
 */
const store = createStore('kru', 'kv')

export interface CachedBootstrap {
  data: Bootstrap
  syncedAt: number
}

export const storage = {
  getConnection: () => get<Connection>('connection', store),
  setConnection: (c: Connection) => set('connection', c, store),
  getBootstrap: () => get<CachedBootstrap>('bootstrap', store),
  setBootstrap: (b: CachedBootstrap) => set('bootstrap', b, store),
  getLastClass: () => get<string>('lastClass', store),
  setLastClass: (name: string) => set('lastClass', name, store),
  getSessions: () => get<Record<string, Session>>('sessions', store),
  setSessions: (s: Record<string, Session>) => set('sessions', s, store),
  getOutbox: () => get<OutboxEntry[]>('outbox', store),
  setOutbox: (o: OutboxEntry[]) => set('outbox', o, store),
  /** Students marked absent today in a class, so the next game that day remembers them. */
  getAbsent: (cls: string, day: string) => get<number[]>(`absent:${cls}:${day}`, store),
  setAbsent: (cls: string, day: string, nos: number[]) => set(`absent:${cls}:${day}`, nos, store),
  /** A game's memory for one class for today (e.g. Name Picker: who has been picked). */
  getDayState: (game: string, cls: string, day: string) => get<unknown>(`day:${game}:${cls}:${day}`, store),
  setDayState: (game: string, cls: string, day: string, data: unknown) => set(`day:${game}:${cls}:${day}`, data, store),
  /** A game's long-term memory for one class (e.g. Class Order: who has had a turn), kept across lessons. */
  /** A game's own things for every class on this phone (InAuction's items). */
  getSharedState: (game: string) => get<unknown>(`shared:${game}`, store),
  setSharedState: (game: string, data: unknown) => set(`shared:${game}`, data, store),
  getKeepState: (game: string, cls: string) => get<unknown>(`keep:${game}:${cls}`, store),
  setKeepState: (game: string, cls: string, data: unknown) => set(`keep:${game}:${cls}`, data, store),
  /** The same memory for every OTHER class (Chainlink's "all classes" play counts). */
  getOtherKeepStates: async (game: string, cls: string): Promise<unknown[]> =>
    (await entries(store)).filter(([k]) => String(k).startsWith(`keep:${game}:`) && k !== `keep:${game}:${cls}`).map(([, v]) => v),
  /** Mixed groups: who already played a game ("class|student id" -> session id), kept on this phone. */
  getPlayed: (game: string) => get<Record<string, string>>(`played:${game}`, store),
  setPlayed: (game: string, played: Record<string, string>) => set(`played:${game}`, played, store),
  /** Henry's changes to the six ready-made mixed groups ("class|student id" -> group), on this phone. */
  getGroupEdits: (game: string) => get<Record<string, number>>(`groups:${game}`, store),
  setGroupEdits: (game: string, edits: Record<string, number>) => set(`groups:${game}`, edits, store),
  /** A tool's own saved settings (for example Talk Timer presets), kept on this phone. */
  getToolState: (slug: string) => get<unknown>(`tool:${slug}`, store),
  setToolState: (slug: string, state: unknown) => set(`tool:${slug}`, state, store),
  /**
   * Sign out: forget the connection and the cached Sheet data.
   * Unsent results (outbox) and games in progress are kept, so nothing is lost.
   */
  async clearAll() {
    await Promise.all([del('connection', store), del('bootstrap', store), del('lastClass', store)])
  },
}

/** Ask the browser not to clear Kru's saved data when space runs low. Returns whether it agreed. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
