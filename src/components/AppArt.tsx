import { lazy, Suspense } from 'react'
import { useLocation } from 'react-router'
import { findGame, SECTIONS } from '../lib/games'
import { screenWorld } from '../lib/worlds'
import './AppArt.css'

/**
 * The art behind and on Kru's own screens (Henry, Dec 29). Paint only: nothing here takes a tap.
 * The characters are the games' own, saved as pictures in public/art/<slug>.svg (plus panda.svg, the red panda mascot).
 */

/** A game's character. Decorative: the game's name is always written next to it. */
export function GameArt({ slug, className = '' }: { slug: string; className?: string }) {
  return <img className={`game-art ${className}`.trim()} src={`/art/${slug}.svg`} alt="" draggable={false} />
}

/** The color of the game type you are looking at; gold everywhere else. */
function tint(path: string): string {
  const [, screen, name = ''] = path.split('/')
  const id = screen === 'library' ? name : findGame(name)?.section
  return SECTIONS.find((s) => s.id === id)?.color ?? 'var(--gold)'
}

/** Three.js is a big piece of code: it arrives after the first screen is up. */
const World3D = lazy(() => import('./World3D'))

/**
 * The world behind Kru's own screens: a 3D scene rendered in Blender, a wash of the game type's color and, on top of
 * that, moving 3D toys. Games cover the whole screen, so not there.
 */
export function Backdrop() {
  const { pathname } = useLocation()
  if (/^\/(play|preview|tool)\//.test(pathname)) return null
  // the dashboard is for reading tables: its world steps well back
  // screens full of names and numbers keep the world, but dimmed and with no floating toys
  const quiet = /^\/(admin|setup|results|mix|study)\b/.test(pathname)
  return (
    <div className={`backdrop-art${quiet ? ' quiet' : ''}`} style={{ '--art': tint(pathname), '--plate': `url("/world/${screenWorld(pathname)}.webp")` } as React.CSSProperties} aria-hidden="true">
      <i className="plate" />
      <i className="shade" />
      {!prefersStill() && (
        <Suspense fallback={null}>
          <World3D quiet={quiet} />
        </Suspense>
      )}
    </div>
  )
}

const prefersStill = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
