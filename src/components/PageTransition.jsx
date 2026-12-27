import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSound } from '../store/sound'
import { FlameLoader, PrintLoader } from './Loaders'

// Section change (All / Candles / 3D): full-screen cover, already in place on the first frame, then wiped away.
//   3D      -> the page is "printed" upwards, one layer at a time
//   Candles -> candle light spreads out from the flame
// Page change: a thin line across the top, so shopping never feels slower.
const COVER_MS = 1050
const LINE_MS = 650

export default function PageTransition({ theme, pathname, section }) {
  const prev = useRef(null)
  const [run, setRun] = useState(null)

  useLayoutEffect(() => {
    const p = prev.current
    prev.current = { theme, pathname, section }
    if (!p) return
    const sectionChanged = p.theme !== theme || (pathname === '/' && p.pathname === '/' && p.section !== section)
    if (sectionChanged) {
      setRun({ id: Date.now(), kind: 'cover', theme })
      useSound.getState().play(theme)
    } else if (p.pathname !== pathname) {
      setRun({ id: Date.now(), kind: 'line', theme })
    }
  }, [theme, pathname, section])

  useEffect(() => {
    if (!run) return
    const t = setTimeout(() => setRun(null), run.kind === 'cover' ? COVER_MS : LINE_MS)
    return () => clearTimeout(t)
  }, [run])

  if (!run) return null
  if (run.kind === 'line') return <div key={run.id} className="page-line" aria-hidden="true" />
  return run.theme === '3d' ? (
    <div key={run.id} className="cover-print" aria-hidden="true">
      <div className="cover-print-sheet"><PrintLoader className="h-24 w-20" /></div>
      <div className="cover-print-rail"><i /></div>
    </div>
  ) : (
    <div key={run.id} className="cover-glow" aria-hidden="true"><FlameLoader className="h-24 w-20" /></div>
  )
}
