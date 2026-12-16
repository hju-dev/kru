import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Henry, Dec 2026: Christmas music keeps playing in Spotify while the games make their sounds. On iPhone only the
// "ambient" audio session mixes with another app; "playback" would stop it.
const scripts = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? scripts(p) : p.endsWith('.js') ? [p] : []
})

describe('sounds mix with music from another app', () => {
  it('every game that sets an audio session asks for ambient, never one that stops Spotify', () => {
    let set = 0
    for (const p of scripts('public')) {
      for (const m of readFileSync(p, 'utf8').matchAll(/audioSession\.type\s*=\s*'([a-z-]+)'/g)) {
        // Noise Light hands the setting back to the phone before it opens the microphone
        if (p.includes('noise-light')) { expect(m[1]).toBe('auto'); continue }
        expect(m[1], p).toBe('ambient')
        set++
      }
    }
    expect(set).toBeGreaterThan(20)
  })
})
