/**
 * iPhone home-screen apps sometimes report a window that is shorter than the screen (by about the status bar, 50 px)
 * after launching or turning sideways, which leaves a blank strip along the bottom. When that happens we give
 * full-screen pages the real screen height ourselves, through the --app-h CSS variable.
 */
export interface Screenish {
  standalone: boolean
  innerWidth: number
  innerHeight: number
  screenWidth: number
  screenHeight: number
}

/** The height to force in px, or 0 to leave the browser alone. */
export function forcedHeight(s: Screenish): number {
  if (!s.standalone) return 0
  // iOS keeps screen.width / height as if upright, other browsers swap them: take the side that is "up" now
  const short = Math.min(s.screenWidth, s.screenHeight)
  const long = Math.max(s.screenWidth, s.screenHeight)
  const want = s.innerWidth > s.innerHeight ? short : long
  const missing = want - s.innerHeight
  // only the known gap: anything bigger is a keyboard or split screen
  return missing > 0 && missing <= 70 ? want : 0
}

export function watchViewport(): void {
  const nav = window.navigator as Navigator & { standalone?: boolean }
  // Safari on iPhone / iPad only: navigator.standalone does not exist elsewhere
  const apply = () => {
    const h = forcedHeight({
      standalone: nav.standalone === true,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
    })
    const root = document.documentElement
    if (h) root.style.setProperty('--app-h', `${h}px`)
    else root.style.removeProperty('--app-h')
  }
  apply()
  // the window size settles a moment after a turn
  const later = () => {
    apply()
    setTimeout(apply, 350)
  }
  window.addEventListener('resize', later)
  window.addEventListener('orientationchange', later)
  window.addEventListener('pageshow', later)
  setTimeout(apply, 600)
}
