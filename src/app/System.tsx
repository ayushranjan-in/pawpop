import { useEffect, useState } from 'react'
import { OwnerApp, type OwnerTab } from './OwnerApp'
import { Host, PartnerView, SecondLookQueue, VetTech } from './Staff'
import { addDays, advanceDays, dogOf, fmtDay, resetDemo, setClock, upcomingPopUps, useDb, you } from './store'
import { setDemoOn, startDirector, useDemo } from './demo'
import './app.css'

// The PawPop system, as a development build: one service, five views on one shared store (src/app/store.ts).
// Addresses: #/app/owner/<tab>, #/app/vettech, #/app/vet, #/app/host, #/app/partner. The bar at the top is for
// demos: switch the view, move the demo clock, reset the example data. The design is in docs/app-design.md.

type View = 'owner' | 'vettech' | 'vet' | 'host' | 'partner'
const VIEWS: { id: View; label: string; who: string }[] = [
  { id: 'owner', label: 'Owner', who: 'the new owner\'s phone' },
  { id: 'vettech', label: 'Vet tech', who: 'Ana at First Sniff' },
  { id: 'vet', label: 'Independent vet', who: 'Dr. Lee, second looks' },
  { id: 'host', label: 'Pop-up host', who: 'the PawPop team' },
  { id: 'partner', label: 'Partner', who: 'a labeled table' },
]
const OWNER_TABS: OwnerTab[] = ['home', 'popups', 'plan', 'people', 'you', 'second-look', 'inbox']

function readRoute(): { view: View; tab: OwnerTab } {
  const [, , view, tab] = window.location.hash.replace(/^#/, '').split('/')
  const v = VIEWS.some((x) => x.id === view) ? (view as View) : 'owner'
  return { view: v, tab: OWNER_TABS.includes(tab as OwnerTab) ? (tab as OwnerTab) : 'home' }
}

export function System() {
  const [route, setRoute] = useState(readRoute)
  const db = useDb()
  useEffect(() => {
    const onHash = () => setRoute(readRoute())
    window.addEventListener('hashchange', onHash)
    document.title = 'PawPop'
    if (!document.getElementById('game-fonts')) {
      const link = document.createElement('link')
      link.id = 'game-fonts'
      link.rel = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap'
      document.head.appendChild(link)
    }
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const demo = useDemo()
  // Demo mode plays the whole service in a loop; turning it off stops the loop.
  useEffect(() => (demo.on ? startDirector() : undefined), [demo.on])
  const me = you(db)
  const dog = dogOf(db, me)
  const next = upcomingPopUps(db)[0]
  const switchTo = (v: View) => {
    window.location.hash = v === 'owner' ? '/app/owner/home' : `/app/${v}`
  }
  return (
    <div className={`system view-${route.view} ${demo.on ? 'is-demo' : ''}`}>
      <div className="demo-bar" role="toolbar" aria-label="Demo controls">
        <span className="demo-tag">Development build · example data</span>
        <a className="demo-game" href="#/play">Play the game ›</a>
        <button className={`demo-toggle ${demo.on ? 'is-on' : ''}`} onClick={() => setDemoOn(!demo.on)} aria-pressed={demo.on}>
          {demo.on ? 'Demo playing · tap to use the app yourself' : 'Play the demo'}
        </button>
        <div className="demo-views">
          {VIEWS.map((v) => (
            <button key={v.id} className={route.view === v.id ? 'is-on' : ''} onClick={() => switchTo(v.id)} title={v.who} disabled={demo.on}>{v.label}</button>
          ))}
        </div>
        {demo.on && demo.caption && (
          <div className="demo-caption" key={demo.beat} aria-live="polite">
            <span className="demo-role">{demo.role}</span>
            <span className="demo-text">{demo.caption}</span>
            <span className="demo-count">{demo.beat} / {demo.total}</span>
          </div>
        )}
        {!demo.on && <div className="demo-clock">
          <span className="demo-now">{fmtDay(db.now)}</span>
          <button onClick={() => advanceDays(1)}>+1 day</button>
          <button onClick={() => advanceDays(7)}>+1 week</button>
          <button onClick={() => advanceDays(30)}>+1 month</button>
          {next && <button onClick={() => setClock(`${next.date}T${next.start}`)}>To the next pop-up</button>}
          {dog?.adoptedOn && <button onClick={() => setClock(`${addDays(dog.adoptedOn ?? '', 340)}T09:00`)}>To the first birthday</button>}
          <button className="demo-reset" onClick={() => { if (window.confirm('Reset the app to its example data? Everything added in this browser is cleared.')) { resetDemo(); window.location.hash = '/app/owner/home' } }}>Reset</button>
        </div>}
      </div>
      <div className={`system-stage stage-${route.view}`} key={demo.on ? `beat-${demo.beat}` : 'live'}>
        {route.view === 'owner' && <OwnerApp tab={route.tab} />}
        {route.view === 'vettech' && <VetTech />}
        {route.view === 'vet' && <SecondLookQueue />}
        {route.view === 'host' && <Host />}
        {route.view === 'partner' && <PartnerView />}
      </div>
      <p className="system-foot">PawPop is a class project for User-Centric Innovation, Columbia University. Development build: example data, no real texts or payments, not veterinary advice. Data stays in this browser.</p>
    </div>
  )
}
