/**
 * Blender renders (PNG) -> the pictures Kru ships: npm run art -- <render folder>
 * World backdrops get a soft bloom on their lights and become public/world/<name>.webp; emblems keep their
 * clear background as public/world/emblem-<name>.webp. Render first with scripts/blender/worlds.py.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const from = process.argv[2]
if (!from) throw new Error('usage: npm run art -- <folder of renders>')
const to = resolve(import.meta.dirname, '..', 'public', 'world')
mkdirSync(to, { recursive: true })

const EMBLEMS = ['quizzes', 'reading', 'speaking', 'writing', 'tools', 'favorites', 'recent']
const BLOOM = "format=gbrp,split[a][b];[b]curves=all='0/0 0.62/0 1/1',gblur=sigma=11[g];[a][g]blend=all_mode=screen:all_opacity=0.85,format=yuv420p"

let total = 0
for (const file of readdirSync(from).filter((f) => f.endsWith('.png'))) {
  const name = file.slice(0, -4)
  const emblem = EMBLEMS.includes(name)
  const out = join(to, `${emblem ? 'emblem-' : ''}${name}.webp`)
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(from, file), '-vf', emblem ? 'scale=192:192:flags=lanczos' : BLOOM, '-c:v', 'libwebp', '-quality', emblem ? '88' : '80', '-compression_level', '6', out])
  total += statSync(out).size
  console.log(out, `${Math.round(statSync(out).size / 1024)} KB`)
}
console.log(`total ${Math.round(total / 1024)} KB`)
