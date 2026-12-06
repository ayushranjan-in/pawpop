import { useEffect, useState } from 'react'
import { Game } from './game/Game'
import { System } from './app/System'

// Two areas, each filling the whole screen: the PawPop game (src/game/) owns every address under #/play, and the
// PawPop system (src/app/) every other address, so the plain site address opens the system. The earlier
// Maya-and-Miso site was retired on 2026-12-06 (it lives in git history before that date).
type Area = 'game' | 'system'
const readArea = (): Area => (window.location.hash.startsWith('#/play') ? 'game' : 'system')

export function App() {
  const [area, setArea] = useState<Area>(readArea)
  useEffect(() => {
    const onHash = () => setArea(readArea())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return area === 'game' ? <Game /> : <System />
}
