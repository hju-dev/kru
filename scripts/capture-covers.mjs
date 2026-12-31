/* global document -- used inside page.evaluate, which runs in the browser */
/**
 * The pictures on the library's game cards: each game's own title screen (or, without one, its first screen), taken at
 * iPhone landscape size in practice mode (placeholder students only). Run `node scripts/capture-covers.mjs` for all of
 * them, or name slugs. Run it again after changing a title screen. Output: public/covers/<slug>.webp.
 * Needs Microsoft Edge (or set KRU_CHROME to a Chromium .exe) and ffmpeg on the PATH.
 */
import { execFileSync } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright'

const ROOT = resolve(import.meta.dirname, '..', 'public')
const OUT = join(ROOT, 'covers')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' }
const games = JSON.parse(readFileSync(join(ROOT, '..', 'games.json'), 'utf8'))

const server = createServer((req, res) => {
  const file = normalize(join(ROOT, decodeURIComponent(req.url.split('?')[0])))
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) return void res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const base = `http://127.0.0.1:${server.address().port}`

const wanted = process.argv.slice(2)
const browser = await chromium.launch(process.env.KRU_CHROME ? { executablePath: process.env.KRU_CHROME } : { channel: 'msedge' })
const tmp = mkdtempSync(join(tmpdir(), 'kru-covers-'))
mkdirSync(OUT, { recursive: true })
for (const g of games.filter((g) => g.status === 'ready' && (!wanted.length || wanted.includes(g.slug)))) {
  const page = await browser.newPage({ viewport: { width: 812, height: 375 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const solo = !g.modes.includes('group')
  const teams = g.fixedTeams ?? (g.twoTeams ? 2 : (g.teamChoices?.[0] ?? 3))
  await page.goto(`${base}/games/${g.slug}/index.html?mock=1&teams=${teams}${solo ? '&mode=solo' : ''}&teacher=0`)
  await page.waitForTimeout(7000) // title scenes play, then their buttons come in
  // only the picture: no buttons over it
  await page.evaluate(() => document.querySelectorAll('.kt-btns, #more, .gear, .ki-nav, .ki-skip, .ki-dots').forEach((e) => e.style.setProperty('display', 'none', 'important')))
  const png = join(tmp, `${g.slug}.png`)
  await page.screenshot({ path: png })
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', 'scale=600:-2', '-quality', '80', join(OUT, `${g.slug}.webp`)])
  console.log(g.slug, errors.length ? `ERRORS: ${errors.join('; ')}` : '')
  await page.close()
}
await browser.close()
server.close()
rmSync(tmp, { recursive: true, force: true })
