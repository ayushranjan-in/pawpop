import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ALONE,
  CUSHION_SAVED,
  PEOPLE,
  SCENES,
  SECOND_LOOK,
  TEN_ANSWERS,
  VET_OPTIONS,
  WITH_PAWPOP,
  type Effects,
  type Option,
  type Panel,
  type Part,
  type PersonId,
  type Scene,
  type StampId,
  type Step,
} from './story'
import './game.css'

// The PawPop game: the same dog's first year, lived twice, in about three and a half minutes.
// Addresses: #/play (splash), #/play/start (the puppy's name), #/play/alone and #/play/pawpop (each
// part's path), #/play/<scene id>, #/play/rewind, #/play/end. A screen opened straight from its address starts from
// the state a typical player would have by then, so a presenter can jump to any moment.
// No score, no points, no collectible rewards: the course textbook warns that "gamification" harms people
// (docs/game-design.md, section 6). The end screen shows the player's own two wavelines instead.

type Point = { x: number; y: number }
type PartSummary = { surprise: number; people: number; low: number; vaccinated: boolean }

type GameState = {
  name: string
  part: Part
  calm: number
  spent: number
  surprise: number
  people: PersonId[]
  stamps: StampId[]
  cushion: boolean | null
  vaccinated: boolean | null
  aloneVaccinatedLate: boolean
  secondLook: boolean
  vetChoice: 'A' | 'B' | null
  wave: Record<Part, Point[]>
  alone: PartSummary | null
}

const START_CALM = 70
const START: GameState = {
  name: 'Biscuit',
  part: 'alone',
  calm: START_CALM,
  spent: 0,
  surprise: 0,
  people: [],
  stamps: [],
  cushion: null,
  vaccinated: null,
  aloneVaccinatedLate: false,
  secondLook: false,
  vetChoice: null,
  wave: { alone: [], pawpop: [] },
  alone: null,
}

const NAMES = ['Biscuit', 'Luna', 'Pepper'] as const
const IMG = (file: string) => `${import.meta.env.BASE_URL}game/${file}`
const money = (n: number) => `$${n.toLocaleString('en-US')}`
const fill = (text: string, name: string) => text.replaceAll('{name}', name)
const clamp = (n: number) => Math.max(0, Math.min(100, n))
/** How the owner feels, in words, so the meter never relies on colour alone. */
const feeling = (calm: number) => (calm < 20 ? 'Overwhelmed' : calm < 40 ? 'Worried' : calm < 60 ? 'Okay' : calm < 80 ? 'Good' : 'Calm')

function apply(state: GameState, e: Effects | undefined): GameState {
  if (!e) return state
  const people = [...state.people]
  for (const p of e.people ?? []) if (!people.includes(p)) people.push(p)
  const stamps = e.stamp && !state.stamps.includes(e.stamp) ? [...state.stamps, e.stamp] : state.stamps
  return {
    ...state,
    calm: clamp(state.calm + (e.calm ?? 0)),
    spent: state.spent + (e.spend ?? 0),
    surprise: state.surprise + (e.surprise ? (e.spend ?? 0) : 0),
    people,
    stamps,
    cushion: e.cushion ?? state.cushion,
    vaccinated: e.vaccinated ?? state.vaccinated,
  }
}

const mark = (s: GameState, x: number): GameState => ({ ...s, wave: { ...s.wave, [s.part]: [...s.wave[s.part], { x, y: s.calm }] } })

/** The crisis bill with PawPop: the part the emergency cushion does not cover is the owner's own money. */
function applyVet(state: GameState, choice: 'A' | 'B'): GameState {
  const price = VET_OPTIONS.find((o) => o.id === choice)?.price ?? 0
  const fromCushion = state.cushion ? CUSHION_SAVED : 0
  const calm = choice === 'A' ? (state.secondLook ? 25 : 15) : 5
  const next = apply(state, { calm, people: state.secondLook ? ['drlee'] : [] })
  return { ...next, spent: next.spent + price, surprise: next.surprise + (price - fromCushion), vetChoice: choice }
}

/** Part 2 starts over on adoption day: same dog, same year, with PawPop. Part 1's numbers are kept for the end. */
function rewind(s: GameState): GameState {
  const low = Math.min(...s.wave.alone.map((p) => p.y), s.calm)
  return {
    ...START,
    name: s.name,
    part: 'pawpop',
    wave: s.wave,
    aloneVaccinatedLate: s.aloneVaccinatedLate,
    alone: { surprise: s.surprise, people: 0, low, vaccinated: !s.aloneVaccinatedLate },
  }
}

const visible = (scene: Scene, s: GameState) => scene.onlyIf !== 'unvaccinated' || s.vaccinated === false
const stepVisible = (step: Step, s: GameState) => step.onlyIf !== 'aloneUnvaccinated' || s.aloneVaccinatedLate

/** The address after a scene: the next scene of its part, or the rewind, or the end. */
function nextAfter(scene: Scene, s: GameState): string {
  const list = scene.part === 'alone' ? ALONE : WITH_PAWPOP
  const rest = list.slice(list.indexOf(scene) + 1).filter((sc) => visible(sc, s))
  if (rest.length) return rest[0].id
  return scene.part === 'alone' ? 'rewind' : 'end'
}

/** Ends a scene: records its waveline point and, at the end of the vaccines scene, whether they waited. */
function finishScene(scene: Scene, s: GameState): GameState {
  let next = mark(s, scene.x)
  if (scene.id === 'vaccines-alone' && next.vaccinated === false) next = { ...next, aloneVaccinatedLate: true }
  return next
}

/** Plays up to `target` with the first open choice everywhere, for addresses opened directly. */
function replayTo(target: string): GameState {
  let s: GameState = { ...START }
  for (const scene of SCENES) {
    if (scene.id === target) return s
    if (scene.part === 'pawpop' && s.part === 'alone') {
      if (target === 'rewind') return s
      s = rewind(s)
      if (target === 'pawpop') return s
    }
    if (!visible(scene, s)) continue
    for (const step of scene.steps) {
      if (!stepVisible(step, s)) continue
      if (step.kind === 'scene') s = apply(s, step.effects)
      if (step.kind === 'choice') {
        const pick = step.options.find((o) => !o.retry && (!o.needsPeople || s.people.length > 0)) ?? step.options[0]
        s = apply(s, pick.effects)
      }
      if (step.kind === 'shop') {
        for (const it of step.items) s = apply(s, { spend: it.cost, surprise: step.surprise })
        s = apply(s, step.afterEffects)
      }
      if (step.kind === 'vet') s = applyVet({ ...s, secondLook: true }, 'A')
      if (step.mark !== undefined) s = mark(s, step.mark)
    }
    s = finishScene(scene, s)
  }
  return s
}

/** The state at the end screen when it is opened directly: a typical full play. */
const replayAll = () => replayTo('__end__')

type Screen =
  | { kind: 'splash' }
  | { kind: 'start' }
  | { kind: 'path'; part: Part }
  | { kind: 'rewind' }
  | { kind: 'scene'; scene: Scene }
  | { kind: 'end' }

function readScreen(): Screen {
  const path = window.location.hash.replace(/^#\/play\/?/, '')
  if (path === '') return { kind: 'splash' }
  if (path === 'start') return { kind: 'start' }
  if (path === 'alone' || path === 'pawpop') return { kind: 'path', part: path }
  if (path === 'rewind') return { kind: 'rewind' }
  if (path === 'end') return { kind: 'end' }
  const scene = SCENES.find((s) => s.id === path)
  return scene ? { kind: 'scene', scene } : { kind: 'splash' }
}

const go = (path: string) => {
  window.location.hash = path ? `/play/${path}` : '/play'
  window.setTimeout(() => window.scrollTo({ top: 0 }), 20)
}

export function Game() {
  const [screen, setScreen] = useState<Screen>(readScreen)
  const [state, setState] = useState<GameState>(START)
  const [started, setStarted] = useState(false)

  useEffect(() => {
    const onHash = () => setScreen(readScreen())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // A screen opened straight from its address, without playing up to it, starts from a typical state.
  useEffect(() => {
    if (started || screen.kind === 'splash' || screen.kind === 'start') return
    const target = screen.kind === 'scene' ? screen.scene.id : screen.kind === 'path' ? screen.part : screen.kind === 'rewind' ? 'rewind' : 'end'
    setState(target === 'end' ? replayAll() : replayTo(target))
    setStarted(true)
  }, [screen, started])

  useEffect(() => {
    document.title = 'PawPop: a dog\'s first year, twice'
    if (!document.getElementById('game-fonts')) {
      const link = document.createElement('link')
      link.id = 'game-fonts'
      link.rel = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap'
      document.head.appendChild(link)
    }
  }, [])

  const begin = (name: string) => {
    setState({ ...START, name })
    setStarted(true)
    go('alone')
  }

  const part: Part = screen.kind === 'scene' ? screen.scene.part : screen.kind === 'path' ? screen.part : state.part
  const muted = part === 'alone' && (screen.kind === 'scene' || screen.kind === 'path')

  return (
    <div className="game">
      <div className={`game-frame ${muted ? 'is-alone' : ''}`}>
        {screen.kind === 'splash' && <Splash />}
        {screen.kind === 'start' && <Start onBegin={begin} />}
        {screen.kind === 'path' && started && <PartPath part={screen.part} state={state} />}
        {screen.kind === 'rewind' && started && <Rewind onGo={() => { setState(rewind(state)); go('pawpop') }} />}
        {screen.kind === 'scene' && started && (
          <SceneView
            key={screen.scene.id}
            scene={screen.scene}
            state={state}
            onDone={(s) => {
              const next = finishScene(screen.scene, s)
              setState(next)
              go(nextAfter(screen.scene, next))
            }}
          />
        )}
        {screen.kind === 'end' && started && <End state={state} />}
      </div>
    </div>
  )
}

function Splash() {
  return (
    <div className="splash">
      <div className="splash-logo">
        <span className="pop-lines" aria-hidden="true" />
        <img src={IMG('logo.png')} alt="PawPop" />
      </div>
      <p className="splash-line">Live a new dog's first year in New York.<br />Then live it again.</p>
      <button className="g-btn g-btn-main" onClick={() => go('start')}>Start</button>
      <p className="splash-note">About 3 minutes. No sound, no sign-up, and nothing leaves your phone.<br />A class prototype for User-Centric Innovation, Columbia University. A story based on our research, not veterinary advice.</p>
    </div>
  )
}

function Start({ onBegin }: { onBegin: (name: string) => void }) {
  const [name, setName] = useState<string>(NAMES[0])
  return (
    <div className="start">
      <img className="start-icon" src={IMG('icon.png')} alt="" />
      <h1 className="g-h1">You're about to adopt a puppy</h1>
      <p className="g-label">Pick a name</p>
      <div className="chips">
        {NAMES.map((n) => (
          <button key={n} className={`chip ${n === name ? 'is-on' : ''}`} onClick={() => setName(n)}>{n}</button>
        ))}
      </div>
      <button className="g-btn g-btn-main" onClick={() => onBegin(name)}>Start {name}'s year</button>
    </div>
  )
}

function Hud({ state, part }: { state: GameState; part: Part }) {
  const people = state.people.map((p) => PEOPLE[p])
  return (
    <div className="hud">
      <div className="hud-top">
        <span className={`part-chip part-${part}`}>{part === 'alone' ? 'Part 1 · On your own' : 'Part 2 · With PawPop'}</span>
        <span className="hud-money" title="Costs nobody warned you about">{money(state.surprise)} in surprises</span>
      </div>
      <div className="hud-row">
        <div className="hud-meter">
          <span className="hud-label">How you feel: <b>{feeling(state.calm)}</b></span>
          <span className="calm-bar"><span style={{ width: `${state.calm}%` }} /></span>
        </div>
        <div className="people-row" aria-label={`${people.length} people you can ask`}>
          {people.length === 0 ? (
            <span className="face face-empty">Nobody to ask yet</span>
          ) : (
            people.map((p) => <span key={p.id} className="face" title={p.name}>{p.initial}</span>)
          )}
        </div>
      </div>
    </div>
  )
}

function PartPath({ part, state }: { part: Part; state: GameState }) {
  const scenes = (part === 'alone' ? ALONE : WITH_PAWPOP).filter((s) => visible(s, state) || s.onlyIf === 'unvaccinated')
  return (
    <div className="map">
      <header className="map-head">
        <img className="map-logo" src={IMG('logo.png')} alt="PawPop" />
        <h1 className="g-h1">{part === 'alone' ? `Part 1: ${state.name}'s first year, on your own` : `Part 2: the same year, with PawPop`}</h1>
        <p className="map-sub">{part === 'alone' ? 'You have a dog, a phone and the internet.' : 'It is the same dog and the same year, and this time PawPop is there.'}</p>
      </header>
      <ol className="path">
        {scenes.map((sc, i) => (
          <li key={sc.id} className={`stop stop-${i % 2 === 0 ? 'left' : 'right'} ${sc.onlyIf ? 'is-maybe' : ''}`}>
            <span className="stop-disc">
              {sc.photo ? <img src={IMG(sc.photo)} alt="" /> : <span className={`stop-panel ${sc.panel?.dark ? 'is-dark' : ''}`}>{sc.panel?.big}</span>}
            </span>
            <span className="stop-name">{sc.title}{sc.onlyIf ? ' (maybe)' : ''}</span>
          </li>
        ))}
      </ol>
      <button className="g-btn g-btn-main sticky-cta" onClick={() => go(scenes[0].id)}>
        {part === 'alone' ? 'Start the year' : 'Back to adoption day'}
      </button>
    </div>
  )
}

function Rewind({ onGo }: { onGo: () => void }) {
  return (
    <div className="rewind">
      <p className="rewind-kicker">Rewind</p>
      <h1 className="g-h1">The same dog and the same year, again</h1>
      <p className="rewind-line">This time PawPop is there.</p>
      <p className="look-up">Look up now. The team will tell you when to go on.</p>
      <button className="g-btn g-btn-main" onClick={onGo}>Back to adoption day</button>
    </div>
  )
}

function SceneView({ scene, state: initial, onDone }: { scene: Scene; state: GameState; onDone: (s: GameState) => void }) {
  const steps = scene.steps.filter((st) => stepVisible(st, initial))
  const [state, setState] = useState(initial)
  const [stepIndex, setStepIndex] = useState(0)
  const step = steps[stepIndex]
  const next = (s: GameState = state) => {
    const marked = step.mark !== undefined ? mark(s, step.mark) : s
    if (stepIndex + 1 < steps.length) {
      setState(marked)
      setStepIndex(stepIndex + 1)
      window.scrollTo({ top: 0 })
    } else onDone(marked)
  }
  const panel: Panel | undefined = step.panel ?? (scene.photo ? undefined : scene.panel)
  const dark = !!panel?.dark
  return (
    <div className={`chapter ${dark ? 'is-dark' : ''}`}>
      <Hud state={state} part={scene.part} />
      {panel ? (
        <div className={`chapter-night ${dark ? '' : 'is-day'}`}>
          <span className="night-clock">{fill(panel.big, state.name)}</span>
          <span className="night-where">{fill(panel.small, state.name)}</span>
          <span className="chapter-tag">{scene.title}</span>
        </div>
      ) : (
        <div className="chapter-photo">
          {scene.video
            ? <video src={IMG(scene.video)} poster={IMG(scene.photo ?? '')} autoPlay muted loop playsInline aria-hidden="true" />
            : <img src={IMG(scene.photo ?? '')} alt="" />}
          <span className="chapter-tag">{scene.title}</span>
        </div>
      )}
      <div className="step-dots" aria-hidden="true">
        {steps.map((_, i) => <span key={i} className={i <= stepIndex ? 'on' : ''} />)}
      </div>
      <StepView key={`${scene.id}-${stepIndex}`} step={step} state={state} setState={setState} onNext={next} />
    </div>
  )
}

function Delta({ before, after }: { before: GameState; after: GameState }) {
  const chips: { text: string; good: boolean }[] = []
  if (feeling(after.calm) !== feeling(before.calm)) chips.push({ text: `You feel: ${feeling(after.calm)}`, good: after.calm > before.calm })
  const people = after.people.length - before.people.length
  if (people > 0) chips.push({ text: `+${people} ${people === 1 ? 'person' : 'people'} to ask`, good: true })
  const surprise = after.surprise - before.surprise
  if (surprise > 0) chips.push({ text: `${money(surprise)} you didn't see coming`, good: false })
  if (!chips.length) return null
  return (
    <div className="deltas">
      {chips.map((c) => <span key={c.text} className={`delta ${c.good ? 'up' : 'down'}`}>{c.text}</span>)}
    </div>
  )
}

function Said({ who, text, name }: { who?: string; text: string; name: string }) {
  return (
    <div className="said">
      {who && <span className="said-who">{who}</span>}
      <p>{fill(text, name)}</p>
    </div>
  )
}

type StepProps = { step: Step; state: GameState; setState: (s: GameState) => void; onNext: (s?: GameState) => void }

function StepView(props: StepProps) {
  const { step } = props
  if (step.kind === 'scene') return <SceneStep {...props} step={step} />
  if (step.kind === 'choice') return <ChoiceStep {...props} step={step} />
  if (step.kind === 'shop') return <ShopStep {...props} step={step} />
  return <VetStep {...props} />
}

function SceneStep({ step, state, onNext }: StepProps & { step: Extract<Step, { kind: 'scene' }> }) {
  const after = useMemo(() => apply(state, step.effects), [state, step])
  // A scene with `auto` moves on by itself, so a presenter never clicks through a moment that needs no choice.
  // The latest onNext and state are read from a ref, so a parent re-render never restarts the timer.
  const latest = useRef({ onNext, after })
  latest.current = { onNext, after }
  useEffect(() => {
    if (!step.auto) return
    const timer = window.setTimeout(() => latest.current.onNext(latest.current.after), step.auto)
    return () => window.clearTimeout(timer)
  }, [step])
  return (
    <div className="step">
      {step.time && <p className="step-time">{step.time}</p>}
      <p className="step-text">{fill(step.text, state.name)}</p>
      {step.quote && <Said who={step.who} text={step.quote} name={state.name} />}
      {step.effects?.stamp && <Stamp id={step.effects.stamp} />}
      <Delta before={state} after={after} />
      {step.auto && <span className="auto-bar" style={{ animationDuration: `${step.auto}ms` }} aria-hidden="true" />}
      <button className="g-btn g-btn-main" onClick={() => onNext(after)}>{fill(step.button ?? 'Continue', state.name)}</button>
    </div>
  )
}

function SearchResults() {
  return (
    <ol className="serp" aria-label="Made-up search results">
      {TEN_ANSWERS.map(([src, text], i) => (
        <li key={i} style={{ animationDelay: `${i * 90}ms` }}><span>{src}</span>{text}</li>
      ))}
    </ol>
  )
}

/** An option's label as the player saw it: "Ask" says whom you would be asking. */
const optionLabel = (o: Option, state: GameState) =>
  o.ask ? `${fill(o.label, state.name)} ${state.people.length ? 'your people' : 'the internet'}` : fill(o.label, state.name)

function ChoiceStep({ step, state, onNext }: StepProps & { step: Extract<Step, { kind: 'choice' }> }) {
  const [picked, setPickedRaw] = useState<Option | null>(null)
  // A look at where another option leads. It changes nothing: the story goes on with the option picked.
  const [peek, setPeek] = useState<Option | null>(null)
  const setPicked = (o: Option | null) => { setPickedRaw(o); setPeek(null) }
  const after = useMemo(() => (picked ? apply(state, picked.effects) : state), [picked, state])
  const others = picked && !picked.retry ? step.options.filter((o) => o !== picked && !(o.needsPeople && state.people.length === 0)) : []
  return (
    <div className="step">
      {step.time && <p className="step-time">{step.time}</p>}
      <p className="step-text">{fill(step.text, state.name)}</p>
      {!picked && (
        <div className="options">
          {step.options.map((o) => {
            const locked = o.needsPeople && state.people.length === 0
            return (
              <button key={o.label} className={`option ${o.ask ? 'option-ask' : ''}`} disabled={locked} onClick={() => setPicked(o)}>
                {o.ask && <span className="ask-icon" aria-hidden="true">?</span>}
                <span>
                  {fill(o.label, state.name)}
                  {o.ask && <small>{state.people.length ? 'Your people' : 'The internet'}</small>}
                  {locked && <small>Nobody to ask yet</small>}
                </span>
              </button>
            )
          })}
        </div>
      )}
      {picked && (
        <>
          <p className="picked">{fill(picked.label, state.name)}</p>
          {picked.answers && <SearchResults />}
          <Said who={picked.who} text={picked.result} name={state.name} />
          <Delta before={state} after={after} />
          {others.length > 0 && (
            <div className="what-if">
              <p className="what-if-label">What if you had chosen</p>
              <div className="what-if-options">
                {others.map((o) => (
                  <button key={o.label} className={`what-if-btn ${peek === o ? 'is-on' : ''}`} onClick={() => setPeek(peek === o ? null : o)}>
                    {optionLabel(o, state)}
                  </button>
                ))}
              </div>
              {peek && (
                <div className="what-if-result">
                  <Said who={peek.who} text={peek.result} name={state.name} />
                  <Delta before={state} after={apply(state, peek.effects)} />
                </div>
              )}
            </div>
          )}
          {picked.retry ? (
            <button className="g-btn" onClick={() => setPicked(null)}>Choose again</button>
          ) : (
            <button className="g-btn g-btn-main" onClick={() => onNext(after)}>Continue</button>
          )}
        </>
      )}
    </div>
  )
}

/** Every item is paid with one button: the list shows what the money went on, and one tap pays it all. */
function ShopStep({ step, state, onNext }: StepProps & { step: Extract<Step, { kind: 'shop' }> }) {
  const [paid, setPaid] = useState(false)
  const total = step.items.reduce((sum, it) => sum + it.cost, 0)
  const final = useMemo(() => {
    let s = state
    for (const it of step.items) s = apply(s, { spend: it.cost, surprise: step.surprise, calm: step.surprise ? -3 : 0 })
    return apply(s, step.afterEffects)
  }, [state, step])
  return (
    <div className="step">
      <p className="step-text">{fill(step.text, state.name)}</p>
      <div className="shop">
        {step.items.map((it) => (
          <div key={it.label} className={`shop-row ${paid ? 'is-paid' : ''}`}>
            {it.text && <p className="sms"><span className="sms-from">PawPop</span>{fill(it.text, state.name)}</p>}
            <div className="shop-item"><span>{it.label}</span><b>{paid ? `Paid ${money(it.cost)}` : money(it.cost)}</b></div>
          </div>
        ))}
      </div>
      {!paid ? (
        <button className="g-btn g-btn-main" onClick={() => setPaid(true)}>{step.all} · {money(total)}</button>
      ) : (
        <>
          <Said text={step.after} name={state.name} />
          <Delta before={state} after={final} />
          <button className="g-btn g-btn-main" onClick={() => onNext(final)}>Continue</button>
        </>
      )}
    </div>
  )
}

function VetStep({ state, setState, onNext }: StepProps) {
  const [phase, setPhase] = useState<'options' | 'second' | 'retry' | 'result'>('options')
  const [s, setS] = useState(state)
  const choose = (id: 'A' | 'B' | 'C') => {
    if (id === 'C') return setPhase('retry')
    const after = applyVet(s, id)
    setS(after)
    setState(after)
    setPhase('result')
  }
  const askSecondLook = () => {
    setS({ ...s, secondLook: true, people: s.people.includes('drlee') ? s.people : [...s.people, 'drlee'] })
    setPhase('second')
  }
  if (phase === 'result') {
    const fromCushion = state.cushion ? CUSHION_SAVED : 0
    const price = s.vetChoice === 'A' ? 1400 : 2900
    return (
      <div className="step">
        <p className="step-time">12:50 a.m.</p>
        <p className="step-text">
          {s.vetChoice === 'A'
            ? `The scope works. ${state.name} is home, asleep on your feet, by 1 a.m.`
            : `The surgery goes fine and ${state.name} comes home the next day. A second look would most likely have told you the scope was enough, for $1,500 less.`}
        </p>
        <div className="bill">
          <p><span>The bill</span><b>{money(price)}</b></p>
          <p><span>From your emergency cushion</span><b>{fromCushion ? `−${money(fromCushion)}` : 'none kept'}</b></p>
          <p className="bill-total"><span>From your own money</span><b>{money(price - fromCushion)}</b></p>
        </div>
        <p className="fact">The bill still hurts. What changed is that you saw the options and their prices, someone independent checked them, and you said yes to the right care.</p>
        <Delta before={state} after={s} />
        <button className="g-btn g-btn-main" onClick={() => onNext(s)}>Continue</button>
      </div>
    )
  }
  return (
    <div className="step">
      <p className="step-time">9:41 p.m. · the partner clinic</p>
      <p className="step-text">Priya is there when you arrive. The X-ray shows the battery in {state.name}'s stomach, and the vet gives you three options, each with its price.</p>
      {phase === 'retry' && <Said who="The clinic's vet" text="I wouldn't wait. A battery can burn the stomach lining within hours. Let's pick one of the other two." name={state.name} />}
      {phase === 'second' && (
        <div className="second-look">
          <span className="said-who">Second look, 15 minutes later</span>
          <p>{fill(SECOND_LOOK.who, state.name)}</p>
          <p className="second-verdict">{SECOND_LOOK.verdict}</p>
          <p>{SECOND_LOOK.detail}</p>
          <p className="second-ask">Questions to ask the clinic's vet</p>
          <ul className="second-questions">{SECOND_LOOK.questions.map((q) => <li key={q}>{q}</li>)}</ul>
          <p className="second-decides">{fill(SECOND_LOOK.decides, state.name)}</p>
          <details className="backstage"><summary>Behind the scenes</summary><p>{SECOND_LOOK.backstage}</p></details>
        </div>
      )}
      <div className="vet-options">
        {VET_OPTIONS.map((o) => (
          <button key={o.id} className={`vet-option ${phase === 'second' && o.id === 'A' ? 'is-advised' : ''}`} onClick={() => choose(o.id)}>
            <span className="vet-id">{o.id}</span>
            <span className="vet-what">{o.what}<small>{o.note}</small></span>
            <b>{money(o.price)}</b>
          </button>
        ))}
      </div>
      {phase !== 'second' && !s.secondLook && (
        <button className="g-btn g-btn-ghost" onClick={askSecondLook}>Ask an independent vet for a second look first</button>
      )}
    </div>
  )
}

/** The player's own two wavelines: how they felt across the year, on their own and with PawPop. */
function Wavelines({ wave }: { wave: Record<Part, Point[]> }) {
  const W = 340, H = 190, L = 34, R = 10, T = 14, B = 34
  const sx = (x: number) => L + (x / 12) * (W - L - R)
  const sy = (y: number) => T + (1 - y / 100) * (H - T - B)
  const line = (pts: Point[]) => [...pts].sort((a, b) => a.x - b.x).map((p) => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ')
  return (
    <svg className="waveline" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Your two wavelines: how you felt across the year on your own and with PawPop">
      <line x1={L} y1={sy(50)} x2={W - R} y2={sy(50)} className="wl-mid" />
      <text x={L - 6} y={sy(92)} className="wl-axis" textAnchor="end">Calm</text>
      <text x={L - 6} y={sy(8)} className="wl-axis" textAnchor="end">Lost</text>
      {[['Adoption', 0], ['Battery night', 3.4], ['First birthday', 12]].map(([label, x]) => (
        <text key={label as string} x={sx(x as number)} y={H - 12} className="wl-axis" textAnchor={x === 0 ? 'start' : x === 12 ? 'end' : 'middle'}>{label}</text>
      ))}
      <polyline points={line(wave.alone)} className="wl-alone" />
      <polyline points={line(wave.pawpop)} className="wl-pawpop" />
      {wave.pawpop.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="3" className="wl-dot" />)}
    </svg>
  )
}

function End({ state }: { state: GameState }) {
  const alone = state.alone ?? { surprise: 0, people: 0, low: 0, vaccinated: true }
  const pawLow = Math.min(...state.wave.pawpop.map((p) => p.y), state.calm)
  const people = state.people.map((p) => PEOPLE[p])
  return (
    <div className="end">
      <p className="rewind-kicker">The same dog, in the same year</p>
      <h1 className="g-h1">{state.name}'s first year, twice</h1>
      <Wavelines wave={state.wave} />
      <div className="legend"><span className="lg-alone">On your own</span><span className="lg-pawpop">With PawPop</span></div>
      <p className="end-caption">The gap between the two lines is what PawPop is for.</p>
      <table className="compare">
        <thead><tr><th /><th>On your own</th><th>With PawPop</th></tr></thead>
        <tbody>
          <tr><td>Costs nobody warned you about</td><td>{money(alone.surprise)}</td><td>{money(state.surprise)}</td></tr>
          <tr><td>People you could ask</td><td>0</td><td>{people.length}</td></tr>
          <tr><td>Your worst moment</td><td>{feeling(alone.low)}</td><td>{feeling(pawLow)}</td></tr>
          <tr><td>Vaccines on time</td><td>{alone.vaccinated ? 'Yes' : 'No'}</td><td>Yes</td></tr>
        </tbody>
      </table>
      <div className="stamps-row">
        {state.stamps.map((s) => <Stamp key={s} id={s} />)}
      </div>
      <h3 className="g-h3">Your people</h3>
      <ul className="people">
        {people.map((p) => <li key={p.id}><b>{p.name}</b><span>{p.note}</span></li>)}
      </ul>
      <div className="reveal">
        <p>Most owners guess a dog costs about $8,000 over its life. It really costs <b>$22,000 to $61,000</b>.</p>
      </div>
      <p className="promise">In your dog's first year, you always have someone to ask.</p>
      <p className="brand-line">New puppy? Meet your people.</p>
      <p className="look-up">When you reach this screen, look up at the team.</p>
      <button className="g-btn g-btn-ghost" onClick={() => go('')}>Play again</button>
    </div>
  )
}

function Stamp({ id }: { id: StampId }) {
  return id === 'first-sniff' ? (
    <span className="stamp stamp-first"><b>First Sniff</b><small>Free · first 30 days</small></span>
  ) : (
    <span className="stamp stamp-birthday"><b>Birthday<br />Sniff</b><small>One year</small></span>
  )
}
