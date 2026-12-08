import { useState } from 'react'
import {
  CUSHION_ITEM,
  PRICE_WORDS,
  addPopUp,
  answerSecondLook,
  bookingsAt,
  checkIn,
  completeBirthday,
  dogOf,
  fmtDay,
  fmtShort,
  fmtTime,
  handOverPlan,
  money,
  planMonthly,
  planOf,
  planTemplate,
  planYearTotal,
  sendQuote,
  today,
  togglePartner,
  upcomingPopUps,
  useDb,
  type Answer,
  type Booking,
  type Db,
  type PlanItem,
  type PopUp,
  type SecondLook,
} from './store'
import { Card, Empty, Field, Kicker, Pill } from './ui'
import { useDemo } from './demo'

// The people behind the service, each with their own screen on the same shared data: Ana at First Sniff,
// Dr. Lee giving second looks, the PawPop host running the pop-up, and a partner at a labeled table.

const ownerOf = (db: Db, b: Booking) => db.owners.find((o) => o.id === b.ownerId) ?? null
const kindLabel = (b: Booking) => (b.kind === 'first-sniff' ? 'First Sniff' : b.kind === 'birthday-sniff' ? 'Birthday Sniff' : 'Coming')

function PopUpPicker({ db, value, onChange }: { db: Db; value: string; onChange: (id: string) => void }) {
  const list = [...db.popUps].sort((a, b) => a.date.localeCompare(b.date))
  return (
    <select className="st-picker" value={value} onChange={(e) => onChange(e.target.value)}>
      {list.map((p) => <option key={p.id} value={p.id}>{fmtDay(p.date)} · {p.place}{p.date < today(db) ? ' (past)' : ''}</option>)}
    </select>
  )
}

/** The pop-up a staff screen opens on: today's if there is one, else the next one. */
function defaultPopUp(db: Db): string {
  return (db.popUps.find((p) => p.date === today(db)) ?? upcomingPopUps(db)[0] ?? db.popUps[0]).id
}

// ---------- Ana, the vet tech at First Sniff ----------
export function VetTech() {
  const db = useDb()
  const [popUpId, setPopUpId] = useState(() => defaultPopUp(db))
  const [open, setOpen] = useState<string | null>(null)
  const demo = useDemo()
  const p = db.popUps.find((x) => x.id === popUpId)
  const visits = bookingsAt(db, popUpId).filter((b) => b.kind !== 'visit').sort((a, b) => (a.slot ?? '').localeCompare(b.slot ?? ''))
  const current = visits.find((b) => b.id === (demo.on ? demo.bookingId : open))
  return (
    <div className="staff">
      <header className="st-head">
        <div>
          <Kicker>First Sniff console · Ana R., licensed vet tech</Kicker>
          <h1>{p ? `${fmtDay(p.date)} · ${p.place}` : 'No pop-up'}</h1>
        </div>
        <PopUpPicker db={db} value={popUpId} onChange={(id) => { setPopUpId(id); setOpen(null) }} />
      </header>
      <div className="st-cols">
        <section className="st-list">
          {visits.length === 0 && <Empty>No First Sniff or Birthday Sniff booked at this pop-up yet.</Empty>}
          {visits.map((b) => {
            const o = ownerOf(db, b)
            const dog = dogOf(db, o)
            return (
              <button key={b.id} className={`st-row ${open === b.id ? 'is-on' : ''}`} onClick={() => setOpen(b.id)}>
                <span className="st-time">{b.slot ? fmtTime(b.slot) : ''}</span>
                <span><b>{dog?.name ?? 'Dog'}</b> with {o?.first}{o?.isYou ? ' (you)' : ''}<small>{kindLabel(b)} · {dog?.breed}, {dog?.ageMonths} months at adoption</small></span>
                <Pill tone={b.status === 'done' ? 'ok' : b.status === 'checked-in' ? 'brand' : 'soft'}>{b.status === 'done' ? 'Done' : b.status === 'checked-in' ? 'Here' : 'Booked'}</Pill>
              </button>
            )
          })}
        </section>
        <section className="st-detail">
          {current && p ? (current.kind === 'first-sniff' ? <FirstSniffVisit key={current.id} db={db} b={current} p={p} /> : <BirthdayVisit db={db} b={current} />) : <Empty>Pick an appointment.</Empty>}
        </section>
      </div>
    </div>
  )
}

const CARE = ['Core vaccines', 'Microchip', 'Dog license'] as const

function FirstSniffVisit({ db, b, p }: { db: Db; b: Booking; p: PopUp }) {
  const o = ownerOf(db, b)
  const dog = dogOf(db, o)
  const demo = useDemo()
  // In demo mode the care is shown as done, so the beat shows the finished visit and its total.
  const [done, setDone] = useState<string[]>(() => (demo.on ? [...CARE] : []))
  const [items, setItems] = useState<PlanItem[]>(() => planTemplate(p.date, dog?.adoptedOn ?? null))
  const [note, setNote] = useState('')
  const header = <h2>{dog?.name} <small>{dog?.breed} · adopted {dog?.adoptedOn ? fmtShort(dog.adoptedOn) : ''} from {dog?.from} · with {o?.first}</small></h2>
  if (b.status === 'done') {
    const plan = planOf(db, b.ownerId)
    return (
      <div className="st-visit">
        {header}
        <Card tone="ok">
          <Kicker>Handed over</Kicker>
          <p>{dog?.name}'s plan is in {o?.first}'s app{plan ? `: ${money(planYearTotal(plan.items))} for the year` : ''}. {o?.first} gets a text a week before every known cost.</p>
        </Card>
      </div>
    )
  }
  if (b.status === 'booked') {
    return (
      <div className="st-visit">
        {header}
        <p>Booked for {b.slot ? fmtTime(b.slot) : 'today'}. Check them in when they arrive, then do the care and the plan together.</p>
        <button className="o-btn o-btn-main" onClick={() => checkIn(b.id)}>Check in {dog?.name}</button>
      </div>
    )
  }
  const setAmount = (id: string, amount: number) => setItems(items.map((x) => (x.id === id ? { ...x, amount } : x)))
  const monthlyItems = items.filter((i) => i.monthly)
  const perMonth = monthlyItems.reduce((s, i) => s + i.amount, 0)
  const dated = items.filter((i) => !i.monthly).reduce((s, i) => s + i.amount, 0)
  return (
    <div className="st-visit">
      {header}
      <Kicker>Done on the spot</Kicker>
      <div className="st-checks">
        {CARE.map((c) => (
          <label key={c}><input type="checkbox" checked={done.includes(c)} onChange={() => setDone(done.includes(c) ? done.filter((x) => x !== c) : [...done, c])} /> {c}</label>
        ))}
      </div>
      <Kicker>The first-year plan, made with {o?.first}</Kicker>
      <div className="st-plan-wrap">
      <table className="st-plan">
        <thead><tr><th>Cost</th><th>When</th><th>Amount</th><th>A year</th><th /></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id} className={i.amount === 0 ? 'is-off' : ''}>
              <td>{i.item}{i.item === CUSHION_ITEM && <small>Set to 0 if {o?.first} doesn't want one</small>}</td>
              <td>{i.monthly ? 'every month' : fmtShort(i.date ?? '')}</td>
              <td><span className="st-dollar">$</span><input type="number" min={0} aria-label={`${i.item} amount`} value={i.amount} onChange={(e) => setAmount(i.id, Math.max(0, Number(e.target.value) || 0))} /></td>
              <td className="st-year">{money(i.monthly ? i.amount * 12 : i.amount)}</td>
              <td><button className="st-remove" aria-label={`Remove ${i.item}`} title="Remove this cost" onClick={() => setItems(items.filter((x) => x.id !== i.id))}>×</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <div className="st-tally" aria-live="polite">
        <span className="st-tally-label">{dog?.name}'s first year</span>
        <span className="st-tally-total">{money(planYearTotal(items))}</span>
        <span className="st-tally-month">about {money(planMonthly(items))} a month</span>
        <span className="st-tally-split">{money(perMonth)} every month ({money(perMonth * 12)} a year), plus {money(dated)} in dated costs</span>
      </div>
      <Field label="A note for the owner"><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example, a little shy with other dogs, which is normal for a shelter puppy." /></Field>
      <button
        className="o-btn o-btn-main"
        disabled={done.length === 0}
        onClick={() => handOverPlan(b.id, { by: 'Ana R.', done: [...done], items: items.filter((i) => i.amount > 0 || i.item === CUSHION_ITEM), note: note.trim() })}
      >
        {done.length === 0 ? 'Tick the care done on the spot first' : 'Hand over the plan and stamp First Sniff'}
      </button>
    </div>
  )
}

function BirthdayVisit({ db, b }: { db: Db; b: Booking }) {
  const o = ownerOf(db, b)
  const dog = dogOf(db, o)
  return (
    <div className="st-visit">
      <h2>{dog?.name}'s Birthday Sniff <small>with {o?.first}</small></h2>
      <p>The yearly check-up and boosters, at the pop-up. Introduce {o?.first} to this year's new owners.</p>
      {b.status === 'done' ? <Pill tone="ok">Done</Pill> : <button className="o-btn o-btn-main" onClick={() => completeBirthday(b.id, 'Ana R.')}>Check-up done</button>}
    </div>
  )
}

// ---------- Dr. Lee, the independent vet ----------
export function SecondLookQueue() {
  const db = useDb()
  const [open, setOpen] = useState<string | null>(null)
  const demo = useDemo()
  const list = [...db.secondLooks].sort((a, b) => (a.status === b.status ? b.createdAt.localeCompare(a.createdAt) : a.status === 'open' ? -1 : 1))
  const s = list.find((x) => x.id === (demo.on ? demo.secondLookId : open))
  return (
    <div className="staff">
      <header className="st-head">
        <div>
          <Kicker>Second look queue · Dr. Lee, independent vet</Kicker>
          <h1>{list.filter((x) => x.status === 'open').length} waiting</h1>
        </div>
        <p className="st-fee">You're paid a flat fee for each second look and earn the same whatever the owner chooses. You check the estimate against the record and the findings, and the vet who examined the dog decides with the owner.</p>
      </header>
      <div className="st-cols">
        <section className="st-list">
          {list.map((x) => (
            <button key={x.id} className={`st-row ${open === x.id ? 'is-on' : ''}`} onClick={() => setOpen(x.id)}>
              <span className="st-time">{fmtShort(x.createdAt)}</span>
              <span><b>{x.dogName}</b> with {db.owners.find((o) => o.id === x.ownerId)?.first}<small>{x.problem.slice(0, 70)}{x.problem.length > 70 ? '...' : ''}</small></span>
              <Pill tone={x.status === 'open' ? 'warn' : 'ok'}>{x.status === 'open' ? 'Open' : 'Answered'}</Pill>
            </button>
          ))}
        </section>
        <section className="st-detail">
          {!s ? <Empty>Pick a request.</Empty> : <SecondLookCase key={s.id} s={s} />}
        </section>
      </div>
    </div>
  )
}

const EMPTY_ANSWER: Answer = { fits: 'fits', prices: 'normal', firstStep: null, questions: [], text: '' }

function SecondLookCase({ s }: { s: SecondLook }) {
  const demo = useDemo()
  // In demo mode the reply starts as this case's example, so the beat shows Dr. Lee's finished second look.
  const start = demo.on && s.sample ? s.sample : EMPTY_ANSWER
  const [a, setA] = useState<Answer>(start)
  const [questions, setQuestions] = useState(start.questions.join('\n'))
  const done = s.status === 'answered' ? s.answer : null
  return (
    <div className="st-visit">
      <h2>{s.dogName} <small>{s.clinic} · sent {fmtShort(s.createdAt)}</small></h2>
      <p>{s.problem}</p>
      {s.note && <p className="st-quote">The owner asks: "{s.note}"</p>}
      <div className="st-record">
        <div>
          <Kicker>From PawPop's record, shared by the owner</Kicker>
          <ul>{s.record.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
        <div>
          <Kicker>From the clinic that examined {s.dogName}</Kicker>
          <p>{s.findings}</p>
          <div className="st-files">{s.files.map((f) => <span key={f} className="st-file">{f}</span>)}</div>
        </div>
      </div>
      <Kicker>The estimate</Kicker>
      <ul className="st-estimate">
        {s.options.map((o) => (
          <li key={o.id} className={(done ?? a).firstStep === o.id ? 'is-on' : ''}><b>{o.id}</b><span>{o.what}<small>{o.note}</small></span><em>{money(o.price)}</em></li>
        ))}
      </ul>
      {done ? (
        <Card tone="ok">
          <p><b>{done.fits === 'fits' ? 'You said the estimate fits the findings.' : 'You said there are questions to ask first.'}</b> Prices {PRICE_WORDS[done.prices]}.{done.firstStep ? ` Ask about option ${done.firstStep} first.` : ''}</p>
          <p className="o-small">{done.text}</p>
          {done.questions.length > 0 && <ul>{done.questions.map((q) => <li key={q}>{q}</li>)}</ul>}
        </Card>
      ) : (
        <>
          <Kicker>Your second look</Kicker>
          {s.sample && (
            <button className="o-text-btn" onClick={() => { setA(s.sample!); setQuestions(s.sample!.questions.join('\n')) }}>Fill in the example reply for this case</button>
          )}
          <div className="st-choose">
            <span>Does the estimate fit what the clinic found?</span>
            <label><input type="radio" checked={a.fits === 'fits'} onChange={() => setA({ ...a, fits: 'fits' })} /> Yes, it fits</label>
            <label><input type="radio" checked={a.fits === 'ask'} onChange={() => setA({ ...a, fits: 'ask' })} /> Ask questions before saying yes</label>
          </div>
          <div className="st-choose">
            <span>The prices, for New York</span>
            {(['normal', 'high', 'low'] as const).map((p) => <label key={p}><input type="radio" checked={a.prices === p} onChange={() => setA({ ...a, prices: p })} /> {p[0].toUpperCase() + p.slice(1)}</label>)}
          </div>
          <Field label="The option worth asking about first">
            <select value={a.firstStep ?? ''} onChange={(e) => setA({ ...a, firstStep: e.target.value || null })}>
              <option value="">None stands out</option>
              {s.options.map((o) => <option key={o.id} value={o.id}>{o.id}: {o.what}</option>)}
            </select>
          </Field>
          <Field label="Questions for the owner to take to their vet (one per line)"><textarea rows={3} value={questions} onChange={(e) => setQuestions(e.target.value)} /></Field>
          <Field label="What you see, in plain words"><textarea rows={3} value={a.text} onChange={(e) => setA({ ...a, text: e.target.value })} /></Field>
          <button
            className="o-btn o-btn-main"
            disabled={!a.text.trim()}
            onClick={() => answerSecondLook(s.id, { ...a, text: a.text.trim(), questions: questions.split('\n').map((q) => q.trim()).filter(Boolean) }, 'Dr. Lee')}
          >
            Send to the owner
          </button>
        </>
      )}
    </div>
  )
}

// ---------- the PawPop host ----------
export function Host() {
  const db = useDb()
  const [popUpId, setPopUpId] = useState(() => defaultPopUp(db))
  const [draft, setDraft] = useState({ date: '', place: 'ACC Manhattan', address: '326 E 110th St' })
  const p = db.popUps.find((x) => x.id === popUpId)
  const list = bookingsAt(db, popUpId)
  return (
    <div className="staff">
      <header className="st-head">
        <div>
          <Kicker>Pop-up host · the PawPop team</Kicker>
          <h1>{p ? `${fmtDay(p.date)} · ${p.place}` : 'No pop-up'}</h1>
        </div>
        <PopUpPicker db={db} value={popUpId} onChange={setPopUpId} />
      </header>
      {p && (
        <div className="st-cols">
          <section className="st-list">
            <Kicker>Who's coming ({list.length})</Kicker>
            {list.length === 0 && <Empty>Nobody yet.</Empty>}
            {list.map((b) => {
              const o = ownerOf(db, b)
              const dog = dogOf(db, o)
              return (
                <div key={b.id} className="st-row">
                  <span className="st-time">{b.slot ? fmtTime(b.slot) : ''}</span>
                  <span><b>{o?.first}{o?.isYou ? ' (you)' : ''}</b>{dog ? ` with ${dog.name}` : ', thinking about a dog'}<small>{kindLabel(b)}</small></span>
                  {b.status === 'booked' ? <button className="o-text-btn" onClick={() => checkIn(b.id)}>Check in</button> : <Pill tone="ok">{b.status === 'done' ? 'Done' : 'Here'}</Pill>}
                </div>
              )
            })}
          </section>
          <section className="st-detail">
            <Kicker>Partner tables</Kicker>
            <p className="st-fee">Every partner table carries the label "Partner. Paid to be here." Partners can pay to be present, never to be recommended.</p>
            {db.partners.map((pa) => (
              <label key={pa.id} className="st-partner">
                <input type="checkbox" checked={p.partnerIds.includes(pa.id)} onChange={() => togglePartner(p.id, pa.id)} />
                <span><b>{pa.name}</b><small>{pa.kind} · table fee {money(pa.tableFee)}</small></span>
              </label>
            ))}
            <p className="st-total">Table fees at this pop-up: {money(p.partnerIds.reduce((s, id) => s + (db.partners.find((x) => x.id === id)?.tableFee ?? 0), 0))}</p>
            <Kicker>Plan a new pop-up</Kicker>
            <Field label="Date"><input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></Field>
            <Field label="Place"><input value={draft.place} onChange={(e) => setDraft({ ...draft, place: e.target.value })} /></Field>
            <Field label="Address"><input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} /></Field>
            <button
              className="o-btn"
              disabled={!draft.date}
              onClick={() => addPopUp({ date: draft.date, start: '10:00', end: '13:00', place: draft.place, address: draft.address, slots: ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30'], partnerIds: [] })}
            >
              Add the pop-up
            </button>
          </section>
        </div>
      )}
    </div>
  )
}

// ---------- a partner at a labeled table ----------
export function PartnerView() {
  const db = useDb()
  const [partnerId, setPartnerId] = useState(db.partners[0]?.id ?? '')
  const [reply, setReply] = useState<Record<string, string>>({})
  const pa = db.partners.find((x) => x.id === partnerId)
  const tables = upcomingPopUps(db).filter((p) => p.partnerIds.includes(partnerId))
  const quotes = db.quotes.filter((q) => q.partnerId === partnerId)
  return (
    <div className="staff">
      <header className="st-head">
        <div>
          <Kicker>Partner table</Kicker>
          <h1>{pa?.name}</h1>
        </div>
        <select className="st-picker" value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
          {db.partners.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </header>
      <p className="st-fee">You pay to be present at the pop-up, at a table labeled "Partner. Paid to be here." You can never pay to be recommended, and you see an owner only when they ask you for a quote.</p>
      <div className="st-cols">
        <section className="st-list">
          <Kicker>Your tables</Kicker>
          {tables.length === 0 && <Empty>No upcoming tables.</Empty>}
          {tables.map((p) => <div key={p.id} className="st-row"><span className="st-time">{fmtShort(p.date)}</span><span><b>{p.place}</b><small>{p.address} · fee {money(pa?.tableFee ?? 0)}</small></span></div>)}
        </section>
        <section className="st-detail">
          <Kicker>Quotes owners asked for</Kicker>
          {quotes.length === 0 && <Empty>No requests yet. Owners ask from their app, if they want to.</Empty>}
          {quotes.map((q) => {
            const o = db.owners.find((x) => x.id === q.ownerId)
            const dog = dogOf(db, o ?? null)
            return (
              <Card key={q.id} tone={q.status === 'sent' ? 'ok' : undefined}>
                <p><b>{o?.first}</b>{dog ? `, ${dog.name}, ${dog.ageMonths} months` : ''} asked on {fmtShort(q.at)}</p>
                {q.status === 'sent' ? <p className="o-small">Sent: {q.reply}</p> : (
                  <>
                    <Field label="Your quote"><input value={reply[q.id] ?? ''} onChange={(e) => setReply({ ...reply, [q.id]: e.target.value })} placeholder="For example: accident-only cover from $16 a month" /></Field>
                    <button className="o-btn o-btn-main" disabled={!(reply[q.id] ?? '').trim()} onClick={() => sendQuote(q.id, (reply[q.id] ?? '').trim())}>Send the quote</button>
                  </>
                )}
              </Card>
            )
          })}
        </section>
      </div>
    </div>
  )
}
