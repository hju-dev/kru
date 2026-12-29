import { useLocation } from 'react-router'
import { findGame, SECTIONS, type SectionId } from '../lib/games'
import './AppArt.css'

/**
 * The art behind and on Kru's own screens (Henry, Dec 29). Paint only: nothing here takes a tap.
 * The characters are the games' own, saved as pictures in public/art/<slug>.svg (plus favorites.svg, a star). No app mascot yet: Henry
 * said no to an owl (Dec 29).
 */

/** A game's character. Decorative: the game's name is always written next to it. */
export function GameArt({ slug, className = '' }: { slug: string; className?: string }) {
  return <img className={`game-art ${className}`.trim()} src={`/art/${slug}.svg`} alt="" draggable={false} />
}

/** The character that stands for a game type on the home screen. */
export const SECTION_ART: Record<SectionId | 'favorites' | 'recent', string> = {
  quizzes: 'quiz-battle',
  reading: 'battle-of-readers',
  speaking: 'tag-team',
  writing: 'category-grid',
  tools: 'dice-spinner',
  favorites: 'favorites',
  recent: 'talk-timer',
}

/** The color of the game type you are looking at; gold everywhere else. */
function tint(path: string): string {
  const [, screen, name = ''] = path.split('/')
  const id = screen === 'library' ? name : findGame(name)?.section
  return SECTIONS.find((s) => s.id === id)?.color ?? 'var(--gold)'
}

const INK = '#100e17'

/** A far sky (soft light and floating letters) and two corners of a classroom. Games cover the whole screen, so not there. */
export function Backdrop() {
  const { pathname } = useLocation()
  if (/^\/(play|preview|tool)\//.test(pathname)) return null
  // the classroom corners only where there is open space: home and "choose a class". Lists and tables need the room.
  const corners = pathname === '/' || pathname.startsWith('/class/')
  return (
    <div className={`backdrop-art${pathname.startsWith('/admin') ? ' quiet' : ''}${corners ? '' : ' plain'}`} style={{ '--art': tint(pathname) } as React.CSSProperties} aria-hidden="true">
      <i className="glow one" />
      <i className="glow two" />
      <span className="float a">A</span>
      <span className="float b">?</span>
      <span className="float c">ก</span>
      <span className="float d">!</span>
      <span className="float e">b</span>
      {/* books with an apple */}
      <svg className="corner left" viewBox="0 0 150 120">
        <g stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="68" cy="114" rx="66" ry="5" fill="#000" stroke="none" opacity=".35" />
          <path d="M8 90h116v22H8z" fill="#2ec4b6" />
          <path d="M18 70h104v20H18z" fill="#ff6b6b" />
          <path d="M12 52h100v18H12z" fill="#9b7bff" />
          <path d="M108 94v14M106 74v12M96 56v10" stroke="#f6f3ec" strokeWidth="5" />
          <path d="M60 24c-20-10-32 10-20 24 6 8 14 4 20 2 6 2 14 6 20-2 12-14 0-34-20-24z" fill="#ff6b6b" />
          <path d="M60 24q-2-10 8-16" fill="none" />
          <path d="M66 14q14-8 18 2-12 8-18-2z" fill="#2ec4b6" />
          <circle cx="50" cy="32" r="4" fill="#fff" stroke="none" opacity=".7" />
        </g>
      </svg>
      {/* a cup of pencils and a globe */}
      <svg className="corner right" viewBox="0 0 160 130">
        <g stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="82" cy="124" rx="74" ry="5" fill="#000" stroke="none" opacity=".35" />
          <circle cx="46" cy="66" r="32" fill="#4cc9f0" />
          <path d="M28 46q18-4 20 10t-14 14q-10 4-16-6M58 80q14-10 18 2" fill="#2ec4b6" />
          <path d="M46 98v16M24 120h44M20 36q-22 40 14 58" fill="none" stroke="#ffb703" strokeWidth="5" />
          <path d="M100 74L90 22l12-4 10 56z" fill="#ffb703" />
          <path d="M112 74l2-62h13l-2 62z" fill="#ff6b6b" />
          <path d="M126 74l14-48 12 4-14 46z" fill="#9b7bff" />
          <path d="M92 72h64l-6 50h-52z" fill="#3e3950" />
          <path d="M96 90h56" stroke="#2ec4b6" strokeWidth="7" />
        </g>
      </svg>
    </div>
  )
}
