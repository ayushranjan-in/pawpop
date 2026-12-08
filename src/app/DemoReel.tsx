import { useEffect, type ReactNode } from 'react'
import { setBeat, setPlaying, useDemo } from './demo'
import { IMG } from './ui'

// The demo reel: the whole PawPop service in eight short scenes, one person each, so a class sees every stakeholder
// without anyone scrolling through the full app. Each scene shows only the one thing that matters for that person,
// sized to fit the screen. It plays by itself (about 5 seconds a scene) and a presenter can pause, step back or step
// on (buttons, or the arrow keys and the space bar). The numbers match the app and the game: Biscuit's first year
// is $2,185, about $182 a month; the battery estimate is $1,400 / $2,900 / $450.

type Beat = { role: string; caption: string; ms: number; scene: ReactNode }

const Phone = ({ children }: { children: ReactNode }) => (
  <div className="reel-phone">
    <div className="reel-phone-top"><img src={IMG('icon.png')} alt="" /><b>PawPop</b></div>
    <div className="reel-phone-body">{children}</div>
  </div>
)
const Panel = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="reel-panel"><p className="reel-panel-title">{title}</p>{children}</div>
)

const BEATS: Beat[] = [
  {
    role: 'New owner',
    caption: 'Alex adopts Biscuit and books a free First Sniff at Saturday\'s pop-up.',
    ms: 8000,
    scene: (
      <Phone>
        <div className="reel-card reel-card-brand reel-in"><small>First Sniff is free</small><b>27 days left in Biscuit's free window</b></div>
        <div className="reel-card reel-in reel-d1"><small>Sat, Dec 12 · ACC Manhattan</small><div className="reel-slots"><span>10:00</span><span className="reel-tap">10:30</span><span>11:00</span></div></div>
        <div className="reel-pill reel-in reel-d2">First Sniff booked · 10:30 a.m.</div>
      </Phone>
    ),
  },
  {
    role: 'Vet tech',
    caption: 'At the pop-up, Ana checks Biscuit in, does the shots, the chip and the license, and builds the year\'s plan.',
    ms: 9000,
    scene: (
      <Panel title="Ana R. · First Sniff · Biscuit">
        <div className="reel-checks">
          <span className="reel-in reel-d1">✓ Core vaccines</span>
          <span className="reel-in reel-d2">✓ Microchip</span>
          <span className="reel-in reel-d3">✓ Dog license</span>
        </div>
        <div className="reel-tally reel-in reel-d4"><small>Biscuit's first year</small><b>$2,185</b><em>about $182 a month</em></div>
      </Panel>
    ),
  },
  {
    role: 'New owner',
    caption: 'The plan lands on Alex\'s phone: every known cost of the first year, before any of them arrives.',
    ms: 8000,
    scene: (
      <Phone>
        <div className="reel-card reel-card-brand reel-in"><small>Made with Ana R.</small><b className="reel-big">$2,185</b><span>for the year, about $182 a month</span></div>
        <div className="reel-list reel-in reel-d1">
          <p><span>Food and supplies</span><b>$95 / mo</b></p>
          <p><span>Vaccine booster · Jan 2</span><b>$30</b></p>
          <p><span>Spay · Jan 19</span><b>$120</b></p>
          <p><span>Emergency cushion</span><b>$40 / mo</b></p>
        </div>
      </Phone>
    ),
  },
  {
    role: 'New owner',
    caption: 'A week before each cost, a text arrives. Nothing comes as a surprise.',
    ms: 7500,
    scene: (
      <Phone>
        <div className="reel-sms reel-drop"><small>PawPop · now</small>Heads-up: Biscuit's booster is on Jan 2. $30, already in your plan.</div>
      </Phone>
    ),
  },
  {
    role: 'New owner',
    caption: '9 p.m.: Biscuit swallows a battery. Alex sends the clinic\'s estimate for a second look, with Biscuit\'s record.',
    ms: 9000,
    scene: (
      <Phone>
        <div className="reel-list reel-in">
          <p><span>A · Remove it with a scope</span><b>$1,400</b></p>
          <p><span>B · Surgery, one night</span><b>$2,900</b></p>
          <p><span>C · Fluids, X-ray in 12 hours</span><b>$450</b></p>
        </div>
        <div className="reel-chips reel-in reel-d1"><span>Biscuit's PawPop record</span><span>X-ray, 2 views</span></div>
        <div className="reel-pill reel-in reel-d2">Sent to an independent vet</div>
      </Phone>
    ),
  },
  {
    role: 'Independent vet',
    caption: 'Dr. Lee, paid the same whatever Alex chooses, checks the estimate against the record. The vet who examined Biscuit decides.',
    ms: 9500,
    scene: (
      <Panel title="Dr. Lee · second look · Biscuit">
        <div className="reel-two">
          <div className="reel-box reel-in"><small>From the clinic</small>One coin battery, still in the stomach. Bright, no vomiting.</div>
          <div className="reel-box reel-in reel-d1"><small>From PawPop's record</small>First Sniff Dec 12 with Ana R. Shots, chip, license.</div>
        </div>
        <div className="reel-verdict reel-in reel-d2"><b>The scope fits what the X-ray shows.</b> Ask about option A first. Prices are normal for New York.</div>
      </Panel>
    ),
  },
  {
    role: 'Pop-up host',
    caption: 'The PawPop team runs each pop-up: who is coming, and the labeled partner tables.',
    ms: 8000,
    scene: (
      <Panel title="Sat, Dec 12 · ACC Manhattan">
        <div className="reel-two">
          <div className="reel-box reel-in"><small>Who's coming</small>Biscuit with Alex · First Sniff 10:30<br />Pickles with Jordan · First Sniff 10:00<br />Priya and Lola · visiting</div>
          <div className="reel-box reel-in reel-d1"><small>Partner tables</small>Steady Paw Insurance<br />Good Bowl Food Co.<br /><em>Every table says: Partner, paid to be here.</em></div>
        </div>
      </Panel>
    ),
  },
  {
    role: 'Partner',
    caption: 'Partners pay for a table, never for a recommendation, and see an owner only when the owner asks for a quote.',
    ms: 9000,
    scene: (
      <Panel title="Steady Paw Insurance (example) · partner table">
        <div className="reel-two">
          <div className="reel-box reel-in"><small>Your table</small>Sat, Dec 12 · ACC Manhattan</div>
          <div className="reel-box reel-in reel-d1"><small>A quote request</small>Alex, Biscuit, 3 months, asked for accident-and-illness cover.</div>
        </div>
      </Panel>
    ),
  },
]

export function DemoReel() {
  const demo = useDemo()
  const n = BEATS.length
  const i = ((demo.beat % n) + n) % n
  const beat = BEATS[i]
  // Auto-advance while playing; the timer restarts on every scene change.
  useEffect(() => {
    if (!demo.playing) return
    const t = window.setTimeout(() => setBeat(i + 1), beat.ms)
    return () => window.clearTimeout(t)
  }, [i, demo.playing, beat.ms])
  // Presenter keys: right arrow on, left arrow back, space pause or play.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setBeat(i + 1)
      else if (e.key === 'ArrowLeft') setBeat(i - 1)
      else if (e.key === ' ') { e.preventDefault(); setPlaying(!demo.playing) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [i, demo.playing])
  return (
    <div className="reel">
      <div className="reel-caption" key={`c-${i}`}>
        <span className="reel-role">{beat.role}</span>
        <p>{beat.caption}</p>
      </div>
      <div className="reel-stage" key={`s-${i}`}>{beat.scene}</div>
      <div className="reel-controls">
        <button onClick={() => setBeat(i - 1)} aria-label="Previous scene">‹</button>
        <button onClick={() => setPlaying(!demo.playing)}>{demo.playing ? 'Pause' : 'Play'}</button>
        <button onClick={() => setBeat(i + 1)} aria-label="Next scene">›</button>
        <span className="reel-dots" aria-hidden="true">{BEATS.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</span>
      </div>
    </div>
  )
}
