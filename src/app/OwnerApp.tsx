import { useState } from 'react'
import {
  PRICE_WORDS,
  addDays,
  adoptNow,
  askPeople,
  birthdayOpen,
  book,
  cancelBooking,
  cushionMonthly,
  cushionSaved,
  daysBetween,
  dogOf,
  fmtDay,
  fmtShort,
  fmtTime,
  freeUntil,
  joinAsYou,
  markPaid,
  money,
  personName,
  planMonthly,
  planOf,
  planYearTotal,
  recordOf,
  requestQuote,
  requestSecondLook,
  takenSlots,
  today,
  upcomingPopUps,
  useDb,
  you,
  type Answer,
  type Db,
  type Dog,
  type Option,
  type PopUp,
} from './store'
import { Card, Empty, Field, IMG, Kicker, Pill, Stamp } from './ui'

// The owner's phone: the app a new dog owner (or someone about to adopt) keeps through the first year.
// Its home is the next pop-up, because PawPop happens in person; the phone carries the plan, the texts and
// the people. Addresses: #/app/owner/<tab>, plus #/app/owner/second-look and #/app/owner/inbox.

export type OwnerTab = 'home' | 'popups' | 'plan' | 'people' | 'you' | 'second-look' | 'inbox'
const TABS: { id: OwnerTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'popups', label: 'Pop-ups' },
  { id: 'plan', label: 'Plan' },
  { id: 'people', label: 'People' },
  { id: 'you', label: 'You' },
]
const NEIGHBORHOODS = ['Harlem', 'East Harlem', 'Upper West Side', 'Manhattan Valley', 'Washington Heights', 'Park Slope', 'Astoria', 'The Bronx']
const go = (tab: OwnerTab) => {
  window.location.hash = `/app/owner/${tab}`
}

export function OwnerApp({ tab }: { tab: OwnerTab }) {
  const db = useDb()
  const me = you(db)
  const dog = dogOf(db, me)
  const unread = db.messages.filter((m) => m.ownerId === 'o-you').length
  return (
    <div className="phone">
      <div className="phone-screen">
        <header className="o-top">
          <img src={IMG('icon.png')} alt="" className="o-icon" />
          <span className="o-brand">PawPop</span>
          {me && (
            <button className="o-bell" onClick={() => go('inbox')} aria-label={`Texts from PawPop, ${unread}`}>
              Texts <b>{unread}</b>
            </button>
          )}
        </header>
        <main className="o-main">
          {!me ? <Join /> : (
            <>
              {tab === 'home' && <Home db={db} dog={dog} />}
              {tab === 'popups' && <PopUps db={db} dog={dog} />}
              {tab === 'plan' && <PlanTab db={db} dog={dog} />}
              {tab === 'people' && <People db={db} />}
              {tab === 'you' && <YouTab db={db} dog={dog} />}
              {tab === 'second-look' && <SecondLookTab db={db} dog={dog} />}
              {tab === 'inbox' && <Inbox db={db} />}
            </>
          )}
        </main>
        {me && (
          <nav className="o-tabs">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => go(t.id)}>{t.label}</button>
            ))}
          </nav>
        )}
      </div>
    </div>
  )
}

// ---------- joining ----------
function Join() {
  const [step, setStep] = useState<'where' | 'you' | 'dog'>('where')
  const [status, setStatus] = useState<'thinking' | 'new-owner'>('new-owner')
  const [first, setFirst] = useState('')
  const [hood, setHood] = useState(NEIGHBORHOODS[0])
  const [dog, setDog] = useState<Omit<Dog, 'id'>>({ name: '', breed: '', ageMonths: 3, adoptedOn: null, from: 'ACC Manhattan' })
  const db = useDb()
  if (step === 'where') {
    return (
      <div className="o-join">
        <img src={IMG('logo.png')} alt="PawPop" className="o-join-logo" />
        <h1>Meet your dog's people before you need them.</h1>
        <p>PawPop is a monthly pop-up for new dog owners in New York. Your dog gets a free First Sniff with a licensed vet tech, you leave with a plan for the first year, and you meet owners nearby you can ask.</p>
        <button className="o-btn o-btn-main" onClick={() => { setStatus('new-owner'); setStep('you') }}>I just adopted a dog</button>
        <button className="o-btn" onClick={() => { setStatus('thinking'); setStep('you') }}>I'm thinking about getting a dog</button>
      </div>
    )
  }
  if (step === 'you') {
    return (
      <div className="o-join">
        <h2>About you</h2>
        <Field label="Your first name"><input value={first} onChange={(e) => setFirst(e.target.value)} placeholder="First name" /></Field>
        <Field label="Your neighborhood">
          <select value={hood} onChange={(e) => setHood(e.target.value)}>{NEIGHBORHOODS.map((n) => <option key={n}>{n}</option>)}</select>
        </Field>
        <p className="o-note">We ask only what the pop-up needs. We never sell anyone's data.</p>
        <button
          className="o-btn o-btn-main"
          disabled={!first.trim()}
          onClick={() => {
            if (status === 'thinking') {
              joinAsYou({ first: first.trim(), neighborhood: hood, status })
              go('home')
            } else {
              setDog({ ...dog, adoptedOn: addDays(today(db), -3) })
              setStep('dog')
            }
          }}
        >
          Continue
        </button>
      </div>
    )
  }
  return (
    <div className="o-join">
      <h2>Your dog</h2>
      <DogForm dog={dog} setDog={setDog} />
      <button
        className="o-btn o-btn-main"
        disabled={!dog.name.trim()}
        onClick={() => {
          joinAsYou({ first: first.trim(), neighborhood: hood, status: 'new-owner', dog: { ...dog, name: dog.name.trim(), breed: dog.breed.trim() || 'Mixed breed' } })
          go('home')
        }}
      >
        Join PawPop
      </button>
    </div>
  )
}

function DogForm({ dog, setDog }: { dog: Omit<Dog, 'id'>; setDog: (d: Omit<Dog, 'id'>) => void }) {
  return (
    <>
      <Field label="Name"><input value={dog.name} onChange={(e) => setDog({ ...dog, name: e.target.value })} placeholder="Your dog's name" /></Field>
      <Field label="Breed or mix"><input value={dog.breed} onChange={(e) => setDog({ ...dog, breed: e.target.value })} placeholder="For example, beagle mix" /></Field>
      <Field label="Age when adopted (months)">
        <input type="number" min={2} max={120} value={dog.ageMonths} onChange={(e) => setDog({ ...dog, ageMonths: Number(e.target.value) || 2 })} />
      </Field>
      <Field label="Adopted on"><input type="date" value={dog.adoptedOn ?? ''} onChange={(e) => setDog({ ...dog, adoptedOn: e.target.value })} /></Field>
      <Field label="Adopted from">
        <select value={dog.from} onChange={(e) => setDog({ ...dog, from: e.target.value })}>
          {['ACC Manhattan', 'Another ACC center', 'A rescue group', 'Somewhere else'].map((f) => <option key={f}>{f}</option>)}
        </select>
      </Field>
    </>
  )
}

// ---------- home ----------
function myBookings(db: Db) {
  return db.bookings.filter((b) => b.ownerId === 'o-you')
}

function Home({ db, dog }: { db: Db; dog: Dog | null }) {
  const me = you(db)!
  const next = upcomingPopUps(db)[0]
  const plan = planOf(db, 'o-you')
  const bookings = myBookings(db)
  const sniff = bookings.find((b) => b.kind === 'first-sniff')
  const sniffPop = sniff && db.popUps.find((p) => p.id === sniff.popUpId)
  const until = freeUntil(dog)
  const daysLeft = until ? daysBetween(today(db), until) : null
  const nextCost = plan?.items.filter((i) => i.date && !i.paid && i.date >= today(db)).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))[0]
  const lastChat = db.chat[db.chat.length - 1]
  return (
    <div className="o-page">
      <h1 className="o-hello">Hi {me.first}{dog ? <span>, and {dog.name}</span> : null}</h1>
      {me.status === 'thinking' && (
        <Card tone="soft">
          <Kicker>Thinking about a dog</Kicker>
          <p className="o-lead">Come to a pop-up before you decide. Meet dogs and their owners, and see what a dog really costs.</p>
          <p className="o-small">Over a lifetime, a dog costs $22,000 to $61,000. Most people guess about $8,000.</p>
          <button className="o-btn o-btn-main" onClick={() => go('popups')}>See the next pop-ups</button>
          <AdoptedNow />
        </Card>
      )}
      {me.status === 'new-owner' && !plan && (
        sniff && sniffPop ? (
          <Card tone="brand">
            <Kicker>Your First Sniff</Kicker>
            <p className="o-lead">{fmtDay(sniffPop.date)} at {sniff.slot ? fmtTime(sniff.slot) : fmtTime(sniffPop.start)}</p>
            <p className="o-small">{sniffPop.place}, {sniffPop.address}. You'll have thirty minutes with Ana R., a licensed vet tech. Bring any shelter papers.</p>
            <Pill tone="ok">{sniff.status === 'checked-in' ? 'Checked in' : 'Booked'}</Pill>
          </Card>
        ) : (
          <Card tone="brand" onClick={() => go('popups')}>
            <Kicker>First Sniff is free</Kicker>
            <p className="o-lead">{daysLeft !== null && daysLeft >= 0 ? `${daysLeft} days left in ${dog?.name}'s free window` : 'Book at the next pop-up'}</p>
            <p className="o-small">The free window runs until {until ? fmtShort(until) : ''}. A licensed vet tech spends thirty minutes with {dog?.name}, does the core vaccines, the microchip and the dog license on the spot, and makes a plan for the first year with you.</p>
            <span className="o-link">Pick a time ›</span>
          </Card>
        )
      )}
      {plan && (
        <Card onClick={() => go('plan')}>
          <Kicker>{dog?.name}'s plan</Kicker>
          <p className="o-lead">{money(planMonthly(plan.items))} a month</p>
          <p className="o-small">{nextCost ? `Next is the ${nextCost.item.toLowerCase()} on ${fmtShort(nextCost.date ?? '')}, ${money(nextCost.amount)}, and we'll text you a week before.` : 'Nothing is due soon.'} {cushionMonthly(plan) > 0 ? `Your emergency cushion holds ${money(cushionSaved(db, plan))}.` : ''}</p>
        </Card>
      )}
      {birthdayOpen(db, dog) && !myBookings(db).some((b) => b.kind === 'birthday-sniff') && (
        <Card tone="soft" onClick={() => go('popups')}>
          <Kicker>Birthday Sniff</Kicker>
          <p className="o-lead">{dog?.name}'s first year is nearly done</p>
          <p className="o-small">The yearly check-up and boosters happen at the pop-up. Book a slot, and meet this year's new owners.</p>
        </Card>
      )}
      {next && (
        <Card onClick={() => go('popups')}>
          <Kicker>Next pop-up</Kicker>
          <p className="o-lead">{fmtDay(next.date)} · {next.place}</p>
          <p className="o-small">{fmtTime(next.start)} to {fmtTime(next.end)}, {next.address}. {db.bookings.filter((b) => b.popUpId === next.id).length} owners coming.</p>
        </Card>
      )}
      <Card onClick={() => go('people')}>
        <Kicker>Owners nearby</Kicker>
        {lastChat ? <p className="o-small"><b>{personName(db, lastChat.by)}:</b> {lastChat.text}</p> : <Empty>Meet people at the pop-up.</Empty>}
      </Card>
      {me.status === 'new-owner' && (
        <Card tone="warn" onClick={() => go('second-look')}>
          <Kicker>Got a big vet estimate?</Kicker>
          <p className="o-small">Before you say yes, an independent vet who isn't paid by the clinic can check it.</p>
          <span className="o-link">Ask for a second look ›</span>
        </Card>
      )}
    </div>
  )
}

function AdoptedNow() {
  const db = useDb()
  const [open, setOpen] = useState(false)
  const [dog, setDog] = useState<Omit<Dog, 'id'>>({ name: '', breed: '', ageMonths: 3, adoptedOn: today(db), from: 'ACC Manhattan' })
  if (!open) return <button className="o-btn" onClick={() => setOpen(true)}>I adopted a dog</button>
  return (
    <div className="o-inline-form">
      <DogForm dog={dog} setDog={setDog} />
      <button className="o-btn o-btn-main" disabled={!dog.name.trim()} onClick={() => adoptNow({ ...dog, name: dog.name.trim(), breed: dog.breed.trim() || 'Mixed breed' })}>
        Add {dog.name.trim() || 'my dog'}
      </button>
    </div>
  )
}

// ---------- pop-ups ----------
function PopUps({ db, dog }: { db: Db; dog: Dog | null }) {
  const me = you(db)!
  const until = freeUntil(dog)
  const plan = planOf(db, 'o-you')
  return (
    <div className="o-page">
      <h1 className="o-title">Pop-ups</h1>
      <p className="o-sub">Once a month at a shelter or a partner vet clinic. Owners and their dogs meet other new owners nearby.</p>
      {upcomingPopUps(db).map((p) => {
        const sniffOpen = me.status === 'new-owner' && !plan && !!until && p.date <= until
        const birthday = birthdayOpen(db, dog)
        return <PopUpCard key={p.id} db={db} p={p} sniffOpen={sniffOpen} birthday={birthday} dogName={dog?.name ?? ''} />
      })}
    </div>
  )
}

function PopUpCard({ db, p, sniffOpen, birthday, dogName }: { db: Db; p: PopUp; sniffOpen: boolean; birthday: boolean; dogName: string }) {
  const mine = db.bookings.find((b) => b.ownerId === 'o-you' && b.popUpId === p.id)
  const taken = takenSlots(db, p.id)
  const coming = db.bookings.filter((b) => b.popUpId === p.id).length
  const partners = p.partnerIds.map((id) => db.partners.find((x) => x.id === id)).filter(Boolean)
  const kind = sniffOpen ? 'first-sniff' : birthday ? 'birthday-sniff' : null
  return (
    <Card>
      <Kicker>{fmtDay(p.date)} · {fmtTime(p.start)} to {fmtTime(p.end)}</Kicker>
      <p className="o-lead">{p.place}</p>
      <p className="o-small">{p.address} · {coming} owners coming</p>
      {partners.length > 0 && (
        <div className="o-partners">
          {partners.map((pa) => <span key={pa!.id} className="o-partner">{pa!.name} <em>Partner, paid to be here</em></span>)}
        </div>
      )}
      {mine ? (
        <div className="o-booked">
          <Pill tone="ok">{mine.kind === 'visit' ? "You're coming" : `${mine.kind === 'first-sniff' ? 'First Sniff' : 'Birthday Sniff'} at ${mine.slot ? fmtTime(mine.slot) : ''}`}</Pill>
          {mine.status === 'booked' && <button className="o-text-btn" onClick={() => cancelBooking(mine.id)}>Cancel</button>}
        </div>
      ) : kind ? (
        <>
          <p className="o-small"><b>{kind === 'first-sniff' ? `Free First Sniff for ${dogName}` : `Birthday Sniff for ${dogName}`}:</b> pick a time.</p>
          <div className="o-slots">
            {p.slots.map((s) => (
              <button key={s} disabled={taken.includes(s)} onClick={() => book('o-you', p.id, kind, s)}>{fmtTime(s)}</button>
            ))}
          </div>
        </>
      ) : (
        <button className="o-btn" onClick={() => book('o-you', p.id, 'visit', null)}>I'll come</button>
      )}
    </Card>
  )
}

// ---------- plan ----------
function PlanTab({ db, dog }: { db: Db; dog: Dog | null }) {
  const plan = planOf(db, 'o-you')
  if (!plan) {
    return (
      <div className="o-page">
        <h1 className="o-title">Plan</h1>
        <Card tone="soft">
          <Kicker>Made with a vet tech, at First Sniff</Kicker>
          <p className="o-lead">Your dog's first year, on one page</p>
          <p className="o-small">At First Sniff, Ana goes through what your dog needs this year and what it costs: food and supplies, flea and heartworm, boosters, the spay or neuter, the one-year check-up and a small emergency cushion. Then we text you a week before every known cost.</p>
          <button className="o-btn o-btn-main" onClick={() => go('popups')}>Book First Sniff</button>
        </Card>
      </div>
    )
  }
  const dated = plan.items.filter((i) => !i.monthly).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
  const monthly = plan.items.filter((i) => i.monthly)
  const paid = dated.filter((i) => i.paid).reduce((s, i) => s + i.amount, 0)
  const toCome = dated.filter((i) => !i.paid).reduce((s, i) => s + i.amount, 0)
  return (
    <div className="o-page">
      <h1 className="o-title">{dog?.name}'s first year</h1>
      <Card tone="brand">
        <Kicker>Made with {plan.by} on {fmtShort(plan.madeOn)}</Kicker>
        <p className="o-big">{money(planYearTotal(plan.items))}<small>for the year, about {money(planMonthly(plan.items))} a month</small></p>
        <div className="o-tally">
          <span><b>{money(paid)}</b>paid so far</span>
          <span><b>{money(toCome)}</b>dated costs still to come</span>
          <span><b>{money(monthly.reduce((s, i) => s + i.amount, 0))}</b>every month</span>
        </div>
        <p className="o-small">Done at First Sniff: {plan.done.join(', ').toLowerCase()}.</p>
        {plan.note && <p className="o-small"><b>{plan.by.split(' ')[0]}'s note:</b> {plan.note}</p>}
      </Card>
      <Kicker>Every month</Kicker>
      <ul className="o-list">
        {monthly.map((i) => <li key={i.id}><span>{i.item}</span><b>{money(i.amount)}</b></li>)}
      </ul>
      {cushionMonthly(plan) > 0 && (cushionSaved(db, plan) > 0
        ? <p className="o-small">Your emergency cushion holds <b>{money(cushionSaved(db, plan))}</b> so far.</p>
        : <p className="o-small">Your emergency cushion starts with next month's {money(cushionMonthly(plan))}.</p>)}
      <Kicker>Known costs this year</Kicker>
      <ul className="o-list">
        {dated.map((i) => (
          <li key={i.id} className={i.paid ? 'is-paid' : ''}>
            <span>{i.item}<small>{fmtShort(i.date ?? '')}{i.noticeSent && !i.paid ? ' · texted' : ''}</small></span>
            <b>{money(i.amount)}</b>
            {i.paid ? <Pill tone="ok">Paid</Pill> : <button className="o-text-btn" onClick={() => markPaid('o-you', i.id)}>Mark paid</button>}
          </li>
        ))}
      </ul>
      <Card tone="warn" onClick={() => go('second-look')}>
        <p className="o-small"><b>A big bill outside the plan?</b> Ask for a second look before you say yes.</p>
      </Card>
    </div>
  )
}

// ---------- people ----------
function People({ db }: { db: Db }) {
  const [q, setQ] = useState('')
  const kinds = ['Vet', 'Groomer', 'Trainer', 'Walker'] as const
  return (
    <div className="o-page">
      <h1 className="o-title">Owners nearby</h1>
      <p className="o-sub">People you met at the pop-up, and the places they actually use. Nobody can pay to be on this list.</p>
      <div className="o-people">
        {db.people.map((p) => (
          <div key={p.id} className="o-person">
            <span className="o-face">{p.first[0]}</span>
            <div><b>{p.first}</b> <small>{p.dog} · {p.neighborhood}</small><p>{p.note}</p></div>
          </div>
        ))}
      </div>
      <Kicker>The walk group</Kicker>
      <div className="o-chat">
        {db.chat.map((c) => (
          <p key={c.id} className={c.by === 'you' ? 'is-you' : ''}><b>{c.by === 'you' ? 'You' : personName(db, c.by)}</b>{c.text}</p>
        ))}
      </div>
      <div className="o-ask">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask your people something" />
        <button className="o-btn o-btn-main" disabled={!q.trim()} onClick={() => { askPeople(q.trim()); setQ('') }}>Ask</button>
      </div>
      <Kicker>Who owners nearby trust</Kicker>
      {kinds.map((k) => db.recommendations.filter((r) => r.kind === k).map((r) => (
        <div key={r.id} className="o-rec">
          <Pill tone="soft">{r.kind}</Pill>
          <b>{r.name}</b> <small>{r.area}</small>
          <p>"{r.note}" <span>Used by {personName(db, r.by)}</span></p>
        </div>
      )))}
    </div>
  )
}

// ---------- you ----------
function YouTab({ db, dog }: { db: Db; dog: Dog | null }) {
  const me = you(db)!
  const plan = planOf(db, 'o-you')
  const birthdayDone = db.bookings.some((b) => b.ownerId === 'o-you' && b.kind === 'birthday-sniff' && b.status === 'done')
  return (
    <div className="o-page">
      <h1 className="o-title">{me.first}</h1>
      <p className="o-sub">{me.neighborhood}{dog ? ` · ${dog.name}, ${dog.breed}, adopted ${dog.adoptedOn ? fmtShort(dog.adoptedOn) : ''} from ${dog.from}` : ' · thinking about a dog'}</p>
      {(plan || birthdayDone) && (
        <div className="o-stamps">
          {plan && <Stamp kind="first" />}
          {birthdayDone && <Stamp kind="birthday" />}
        </div>
      )}
      <Kicker>Quotes you can ask for</Kicker>
      <p className="o-small">Partners have a labeled table at the pop-up. They see only what you send them, when you ask. They can never pay to be recommended.</p>
      {db.partners.map((pa) => {
        const q = db.quotes.find((x) => x.partnerId === pa.id && x.ownerId === 'o-you')
        return (
          <div key={pa.id} className="o-rec">
            <b>{pa.name}</b> <small>{pa.kind}</small>
            <p>{pa.offer}</p>
            {q ? <Pill tone={q.status === 'sent' ? 'ok' : 'soft'}>{q.status === 'sent' ? 'Quote received, see Texts' : 'Asked'}</Pill> : <button className="o-text-btn" onClick={() => requestQuote(pa.id)}>Ask for a quote</button>}
          </div>
        )
      })}
      <Kicker>Your data</Kicker>
      <p className="o-small">PawPop never sells anyone's data. Your plan is shared only with the vet tech who made it with you. Your dog's record goes to an independent vet only when you ask for a second look and say yes to sharing it.</p>
    </div>
  )
}

// ---------- second look ----------
type SecondLookForm = { clinic: string; problem: string; findings: string; files: string[]; options: Option[]; note: string; sample?: Answer }
const BLANK: SecondLookForm = { clinic: '', problem: '', findings: '', files: [], options: [{ id: 'A', what: '', price: 0, note: '' }, { id: 'B', what: '', price: 0, note: '' }], note: '' }
/** The battery night from the board and the game, as an example request with its own example reply. */
const BATTERY_EXAMPLE: SecondLookForm = {
  clinic: 'Partner clinic, Amsterdam Ave',
  problem: 'Swallowed a battery from the TV remote about 40 minutes ago.',
  findings: 'X-ray: one coin battery, about 20 mm, still in the stomach. Bright and alert, no vomiting so far.',
  files: ['Abdominal X-ray, 2 views', "Tonight's exam notes"],
  options: [
    { id: 'A', what: 'Remove it with a scope', price: 1400, note: 'No surgery, home tonight' },
    { id: 'B', what: 'Surgery, one night', price: 2900, note: "If the scope can't reach it" },
    { id: 'C', what: 'Fluids, X-ray again in 12 hours', price: 450, note: 'Only if it can pass safely' },
  ],
  note: 'Is the scope the right first step, or can we wait?',
  sample: {
    fits: 'fits',
    prices: 'normal',
    firstStep: 'A',
    questions: ["If the scope can't reach it, do you go straight to surgery tonight?", 'Will you check the stomach lining once the battery is out?'],
    text: "The battery is still in the stomach, where a scope can reach it, and surgery only makes sense if the scope fails. A battery can burn the stomach lining, so waiting isn't safe.",
  },
}

function SecondLookTab({ db, dog }: { db: Db; dog: Dog | null }) {
  const mine = db.secondLooks.filter((s) => s.ownerId === 'o-you').slice().reverse()
  const [form, setForm] = useState<SecondLookForm>(BLANK)
  const [consent, setConsent] = useState(false)
  const record = recordOf(db, 'o-you')
  const name = dog?.name ?? 'your dog'
  const ready = !!dog && consent && form.problem.trim() && form.findings.trim() && form.options.every((o) => o.what.trim() && o.price > 0)
  const setOpt = (i: number, patch: Partial<Option>) => setForm({ ...form, options: form.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) })
  return (
    <div className="o-page">
      <h1 className="o-title">Second look</h1>
      <p className="o-sub">Before you say yes to a big estimate, an independent vet who isn't paid by the clinic checks it against {name}'s record and what the clinic found. The vet who examined {name} still makes the call with you.</p>
      {mine.map((s) => (
        <Card key={s.id} tone={s.status === 'answered' ? 'ok' : 'soft'}>
          <Kicker>{s.answer ? `Answered by ${s.answer.by}` : 'With an independent vet'}</Kicker>
          <p className="o-small">{s.problem}</p>
          <ul className="o-list">
            {s.options.map((o) => (
              <li key={o.id} className={s.answer?.firstStep === o.id ? 'is-advised' : ''}><span>{o.id}. {o.what}<small>{o.note}</small></span><b>{money(o.price)}</b></li>
            ))}
          </ul>
          {s.answer && (
            <div className="o-verdict">
              <p><b>{s.answer.fits === 'fits' ? 'The estimate fits what the clinic found.' : 'Ask some questions before you say yes.'}</b> The prices are {PRICE_WORDS[s.answer.prices]}.{s.answer.firstStep ? ` Ask about option ${s.answer.firstStep} first.` : ''}</p>
              <p>{s.answer.text}</p>
              {s.answer.questions.length > 0 && (
                <>
                  <p className="o-verdict-head">Take these to your vet</p>
                  <ul>{s.answer.questions.map((q) => <li key={q}>{q}</li>)}</ul>
                </>
              )}
              <p><b>The vet who examined {s.dogName} makes the call with you.</b></p>
            </div>
          )}
        </Card>
      ))}
      {!dog ? <Empty>Add your dog first, then you can ask for a second look.</Empty> : (
        <Card>
          <Kicker>New request for {dog.name}</Kicker>
          <button className="o-text-btn" onClick={() => setForm(BATTERY_EXAMPLE)}>Fill in an example (a swallowed battery)</button>
          <Field label="What happened"><textarea value={form.problem} onChange={(e) => setForm({ ...form, problem: e.target.value, sample: undefined })} rows={2} /></Field>
          <Field label="What the clinic found (from the exam notes)"><textarea value={form.findings} onChange={(e) => setForm({ ...form, findings: e.target.value, sample: undefined })} rows={2} /></Field>
          <Field label="Clinic"><input value={form.clinic} onChange={(e) => setForm({ ...form, clinic: e.target.value })} /></Field>
          <Field label="Files from the clinic (X-rays, notes, lab results)">
            <input type="file" multiple onChange={(e) => setForm({ ...form, files: [...form.files, ...Array.from(e.target.files ?? []).map((f) => f.name)] })} />
          </Field>
          {form.files.length > 0 && <div className="o-files">{form.files.map((f) => <span key={f}>{f}</span>)}</div>}
          <p className="o-small"><b>The estimate</b></p>
          {form.options.map((o, i) => (
            <div key={o.id} className="o-opt">
              <b>{o.id}</b>
              <input value={o.what} onChange={(e) => setOpt(i, { what: e.target.value })} placeholder="What the clinic offers" aria-label={`Option ${o.id}`} />
              <input type="number" value={o.price || ''} onChange={(e) => setOpt(i, { price: Number(e.target.value) })} placeholder="$" aria-label={`Option ${o.id} price`} />
            </div>
          ))}
          {form.options.length < 3 && <button className="o-text-btn" onClick={() => setForm({ ...form, options: [...form.options, { id: 'C', what: '', price: 0, note: '' }] })}>Add option C</button>}
          <Field label="Your question"><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          <div className="o-shared">
            <p className="o-small"><b>{dog.name}'s PawPop record goes with it</b></p>
            <ul>{record.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
          <label className="o-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> Share {dog.name}'s record and these files with an independent vet for this second look</label>
          <button
            className="o-btn o-btn-main"
            disabled={!ready}
            onClick={() => {
              requestSecondLook({ ownerId: 'o-you', dogName: dog.name, clinic: form.clinic || 'A clinic', problem: form.problem, findings: form.findings, files: form.files, options: form.options, note: form.note, sample: form.sample })
              setForm(BLANK)
              setConsent(false)
            }}
          >
            Send to an independent vet
          </button>
        </Card>
      )}
    </div>
  )
}

// ---------- inbox ----------
function Inbox({ db }: { db: Db }) {
  const mine = db.messages.filter((m) => m.ownerId === 'o-you').slice().sort((a, b) => b.at.localeCompare(a.at))
  return (
    <div className="o-page">
      <h1 className="o-title">Texts</h1>
      <p className="o-sub">PawPop texts you a week before every known cost, and never sends ads.</p>
      {mine.length === 0 && <Empty>Nothing yet.</Empty>}
      {mine.map((m) => (
        <div key={m.id} className={`o-sms o-sms-${m.kind}`}>
          <span>{m.from} · {fmtShort(m.at)}</span>
          <p>{m.body}</p>
        </div>
      ))}
    </div>
  )
}
