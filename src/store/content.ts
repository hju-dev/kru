import { create } from 'zustand'
import { ApiError } from '../lib/api'
import { loadItems, mySets, putItems, syncContent, type ContentItem } from '../lib/content'
import type { Connection, QuizSet } from '../types'

interface ContentState {
  items: ContentItem[]
  /** Henry's own question sets, ready for the games */
  mine: QuizSet[]
  /** why the last sync failed, in words; null when it worked */
  problem: string | null
  load: () => Promise<void>
  put: (changed: ContentItem[], conn: Connection | null) => Promise<void>
  sync: (conn: Connection | null) => Promise<void>
}

const show = (items: ContentItem[]) => ({ items, mine: mySets(items) })

export const useContent = create<ContentState>()((set, get) => ({
  items: [],
  mine: [],
  problem: null,

  async load() {
    set(show(await loadItems()))
  },

  async put(changed, conn) {
    set(show(await putItems(changed)))
    await get().sync(conn)
  },

  async sync(conn) {
    if (!conn || conn.url === 'demo') return get().load()
    try {
      set({ ...show(await syncContent(conn)), problem: null })
    } catch (err) {
      await get().load()
      const old = err instanceof ApiError && err.message.includes('unknown-action')
      set({ problem: old ? 'Your Sheet script is out of date. Redeploy Code.gs to sync this page between devices.' : (err as Error).message })
    }
  },
}))
