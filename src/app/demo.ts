// Demo mode: a short loop that plays the whole PawPop service on the real app, one beat per person, so a class can
// see every stakeholder's screen in about 20 seconds. It drives the shared store (src/app/store.ts) with the same
// actions the screens use and moves between views; each beat carries a caption naming who is acting. It is on by
// default; switching it off resets the example data so anyone can use the full app by hand. The choice is kept in
// this browser (localStorage key below).
import { useSyncExternalStore } from 'react'
import {
  BATTERY_EXAMPLE,
  addDays,
  answerSecondLook,
  book,
  checkIn,
  dogOf,
  getDb,
  handOverPlan,
  joinAsYou,
  markPaid,
  planTemplate,
  requestQuote,
  requestSecondLook,
  resetDemo,
  setClock,
  today,
  upcomingPopUps,
  you,
} from './store'

export type DemoState = {
  on: boolean
  role: string
  caption: string
  beat: number
  total: number
  /** What the staff screens open on while the demo plays. */
  bookingId: string | null
  secondLookId: string | null
}

const KEY = 'pawpop-demo-mode'
const readOn = () => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

let state: DemoState = { on: readOn(), role: '', caption: '', beat: 0, total: 0, bookingId: null, secondLookId: null }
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

/** Turns demo mode on or off. Turning it off clears the demo's data, so the full app starts from its example data. */
export function setDemoOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* storage refused: the choice lasts for this page only */
  }
  setDemo({ on, role: '', caption: '', beat: 0, bookingId: null, secondLookId: null })
  if (!on) {
    resetDemo()
    window.location.hash = '/app/owner/home'
  }
}

type Beat = { role: string; caption: string; ms: number; run: () => void }
const go = (hash: string) => {
  window.location.hash = hash
}
const myFirstSniff = () => getDb().bookings.find((b) => b.ownerId === 'o-you' && b.kind === 'first-sniff')
const mySecondLook = () => getDb().secondLooks.find((s) => s.ownerId === 'o-you')

const BEATS: Beat[] = [
  {
    role: 'Owner',
    caption: 'Alex adopts Biscuit and joins PawPop. First Sniff is free in the first 30 days.',
    ms: 2200,
    run: () => {
      resetDemo()
      const d = getDb()
      joinAsYou({ first: 'Alex', neighborhood: 'Harlem', status: 'new-owner', dog: { name: 'Biscuit', breed: 'Beagle mix', ageMonths: 3, adoptedOn: addDays(today(d), -3), from: 'ACC Manhattan' } })
      setDemo({ bookingId: null, secondLookId: null })
      go('/app/owner/home')
    },
  },
  {
    role: 'Owner',
    caption: "Alex books a free First Sniff at Saturday's pop-up.",
    ms: 2000,
    run: () => {
      const p = upcomingPopUps(getDb())[0]
      if (p) book('o-you', p.id, 'first-sniff', p.slots.find((s) => s === '10:30') ?? p.slots[1] ?? p.slots[0])
      go('/app/owner/popups')
    },
  },
  {
    role: 'Vet tech',
    caption: "At the pop-up, Ana checks Biscuit in, does the shots, the chip and the license, and builds the year's plan with a live total.",
    ms: 2800,
    run: () => {
      const b = myFirstSniff()
      if (b) {
        checkIn(b.id)
        setDemo({ bookingId: b.id })
      }
      go('/app/vettech')
    },
  },
  {
    role: 'Owner',
    caption: "Ana hands over the plan, and Biscuit's $2,185 first year lands on Alex's phone.",
    ms: 2200,
    run: () => {
      const d = getDb()
      const b = myFirstSniff()
      const p = d.popUps.find((x) => x.id === b?.popUpId)
      const dog = dogOf(d, you(d))
      if (b && p) handOverPlan(b.id, { by: 'Ana R.', done: ['Core vaccines', 'Microchip', 'Dog license'], items: planTemplate(p.date, dog?.adoptedOn ?? null), note: 'Healthy and curious. A little shy with bigger dogs.' })
      go('/app/owner/plan')
    },
  },
  {
    role: 'Owner',
    caption: 'Weeks later, a text arrives a week before every known cost.',
    ms: 2000,
    run: () => {
      setClock(`${addDays(today(getDb()), 40)}T09:00`)
      // The first booster's date has passed by now; Alex paid it after the reminder text.
      const booster = getDb().plans.find((p) => p.ownerId === 'o-you')?.items.find((i) => i.item === 'Vaccine booster')
      if (booster) markPaid('o-you', booster.id)
      go('/app/owner/inbox')
    },
  },
  {
    role: 'Owner',
    caption: "9 p.m.: Biscuit swallows a battery. Alex sends the clinic's estimate for a second look, with Biscuit's record.",
    ms: 2400,
    run: () => {
      requestSecondLook({ ownerId: 'o-you', dogName: 'Biscuit', ...BATTERY_EXAMPLE })
      setDemo({ secondLookId: mySecondLook()?.id ?? null })
      go('/app/owner/second-look')
    },
  },
  {
    role: 'Independent vet',
    caption: "Dr. Lee, paid the same whatever Alex chooses, reads Biscuit's record and the clinic's X-ray.",
    ms: 2600,
    run: () => go('/app/vet'),
  },
  {
    role: 'Owner',
    caption: 'Alex takes the questions back to the clinic. The vet who examined Biscuit makes the call.',
    ms: 2400,
    run: () => {
      const s = mySecondLook()
      if (s?.sample) answerSecondLook(s.id, s.sample, 'Dr. Lee')
      go('/app/owner/second-look')
    },
  },
  {
    role: 'Pop-up host',
    caption: "The PawPop team runs each pop-up: who's coming, check-in, and the labeled partner tables.",
    ms: 2000,
    run: () => go('/app/host'),
  },
  {
    role: 'Partner',
    caption: 'Partners pay for a table, never for a recommendation, and see an owner only when asked for a quote.',
    ms: 2400,
    run: () => {
      requestQuote('pa-insurer')
      go('/app/partner')
    },
  },
]

/** Plays the beats in a loop until the returned function is called. */
export function startDirector(): () => void {
  let cancelled = false
  let timer = 0
  let i = 0
  const step = () => {
    if (cancelled) return
    const n = i % BEATS.length
    const b = BEATS[n]
    b.run()
    setDemo({ role: b.role, caption: b.caption, beat: n + 1, total: BEATS.length })
    i++
    timer = window.setTimeout(step, b.ms)
  }
  step()
  return () => {
    cancelled = true
    window.clearTimeout(timer)
  }
}
