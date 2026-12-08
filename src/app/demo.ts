// Demo mode: a short presenter reel of the whole PawPop service, one focused scene per person (src/app/DemoReel.tsx),
// shown instead of the full app. It is on by default so the projector shows the reel; switching it off opens the
// full app, whose data the reel never touches. The choice is kept in this browser (localStorage key below).
import { useSyncExternalStore } from 'react'

export type DemoState = { on: boolean; beat: number; playing: boolean }

const KEY = 'pawpop-demo-mode'
const readOn = () => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

let state: DemoState = { on: readOn(), beat: 0, playing: true }
const listeners = new Set<() => void>()
const setDemo = (patch: Partial<DemoState>) => {
  state = { ...state, ...patch }
  for (const l of listeners) l()
}

export const useDemo = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )

/** Turns demo mode on (the reel, from its first scene) or off (the full app, on the owner's home). */
export function setDemoOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* storage refused: the choice lasts for this page only */
  }
  setDemo({ on, beat: 0, playing: true })
  if (!on) window.location.hash = '/app/owner/home'
}

export const setBeat = (beat: number) => setDemo({ beat })
export const setPlaying = (playing: boolean) => setDemo({ playing })
