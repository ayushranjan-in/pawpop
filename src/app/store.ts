// The PawPop system's shared data: one store for every view (owner, vet tech, independent vet, pop-up host,
// partner), kept in this browser's localStorage. It is a development build: no server, no accounts, no real texts
// or payments. Two windows of the same browser stay in step through the `storage` event; two devices do not sync.
// A demo clock stands in for the calendar, so a presenter can move through a dog's first year in minutes; moving
// it delivers every heads-up text that fell due on the way. The design is in docs/app-design.md.
// Every part of the service is in `PawPop - The Project.docx`: dogs only; no payment plan, lender or data use;
// partners pay to be present, never to be recommended.

import { useSyncExternalStore } from 'react'

export type Id = string
export type OwnerStatus = 'thinking' | 'new-owner'

export type Dog = { id: Id; name: string; breed: string; ageMonths: number; adoptedOn: string | null; from: string }
export type Owner = { id: Id; first: string; neighborhood: string; status: OwnerStatus; dogId: Id | null; joinedOn: string; isYou?: boolean }
export type PopUp = { id: Id; date: string; start: string; end: string; place: string; address: string; slots: string[]; partnerIds: Id[] }
export type BookingKind = 'first-sniff' | 'birthday-sniff' | 'visit'
export type Booking = { id: Id; ownerId: Id; popUpId: Id; kind: BookingKind; slot: string | null; status: 'booked' | 'checked-in' | 'done' }
export type PlanItem = { id: Id; item: string; amount: number; date: string | null; monthly: boolean; paid: boolean; noticeSent: boolean }
/** The plan made at First Sniff. The emergency cushion is one of its monthly rows; $0 means no cushion. */
export type Plan = { ownerId: Id; madeOn: string; by: string; done: string[]; items: PlanItem[]; note: string }
export type Message = { id: Id; ownerId: Id; at: string; from: string; body: string; kind: 'heads-up' | 'pawpop' | 'second-look' | 'people' | 'partner' }
export type Person = { id: Id; first: string; dog: string; neighborhood: string; note: string }
export type Recommendation = { id: Id; kind: 'Vet' | 'Groomer' | 'Trainer' | 'Walker'; name: string; area: string; by: Id; note: string }
export type ChatLine = { id: Id; by: Id; at: string; text: string }
export type Option = { id: string; what: string; price: number; note: string }
/** An independent vet's reply. It checks the estimate against the findings; the vet who examined the dog decides. */
export type Answer = {
  fits: 'fits' | 'ask'
  prices: 'normal' | 'high' | 'low'
  /** The option worth asking about first, if one stands out. */
  firstStep: string | null
  questions: string[]
  text: string
}
/** A second look: the owner's question with the dog's PawPop record and what the treating clinic found and shared,
 * sent only with the owner's consent. `sample` is an example reply for this case alone, for demos. */
export type SecondLook = {
  id: Id
  ownerId: Id
  createdAt: string
  dogName: string
  clinic: string
  problem: string
  findings: string
  files: string[]
  options: Option[]
  note: string
  record: string[]
  sample?: Answer
  status: 'open' | 'answered'
  answer?: Answer & { by: string; at: string }
}
export type Partner = { id: Id; name: string; kind: string; offer: string; tableFee: number }
export type QuoteRequest = { id: Id; ownerId: Id; partnerId: Id; at: string; status: 'asked' | 'sent'; reply?: string }

export type Db = {
  version: number
  now: string
  owners: Owner[]
  dogs: Dog[]
  popUps: PopUp[]
  bookings: Booking[]
  plans: Plan[]
  messages: Message[]
  people: Person[]
  recommendations: Recommendation[]
  chat: ChatLine[]
  secondLooks: SecondLook[]
  partners: Partner[]
  quotes: QuoteRequest[]
}

const KEY = 'pawpop-system-v1'
// Version 2: the second look carries the record and the clinic's findings; the cushion is a plan row only.
const VERSION = 2

// ---------- dates (local calendar dates, "YYYY-MM-DD" and "YYYY-MM-DDTHH:mm") ----------
const pad = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const isoTime = (d: Date) => `${isoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
export function toDate(iso: string): Date {
  const [d, t] = iso.split('T')
  const [y, m, day] = d.split('-').map(Number)
  const [h, min] = (t ?? '00:00').split(':').map(Number)
  return new Date(y, m - 1, day, h, min)
}
export const addDays = (iso: string, days: number) => {
  const d = toDate(iso)
  d.setDate(d.getDate() + days)
  return iso.includes('T') ? isoTime(d) : isoDate(d)
}
export const daysBetween = (a: string, b: string) => Math.round((toDate(b.slice(0, 10)).getTime() - toDate(a.slice(0, 10)).getTime()) / 86400000)
export const fmtDay = (iso: string) => toDate(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
export const fmtShort = (iso: string) => toDate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export const fmtTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'a.m.' : 'p.m.'}`
}
export const money = (n: number) => `$${n.toLocaleString('en-US')}`

/** The next Saturday on or after `iso` (a date). */
function nextSaturday(iso: string): string {
  const d = toDate(iso)
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7))
  return isoDate(d)
}

// ---------- the seed ----------
let counter = 0
export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`

export const FREE_WINDOW_DAYS = 30

function seed(): Db {
  const today = isoDate(new Date())
  const sat1 = nextSaturday(today)
  const sat2 = addDays(sat1, 7)
  const sun3 = addDays(sat1, 15)
  const sat4 = addDays(sat1, 35)
  const slots = (start: number, count: number) => Array.from({ length: count }, (_, i) => `${pad(start + Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`)
  const db: Db = {
    version: VERSION,
    now: `${today}T09:00`,
    owners: [
      { id: 'o-jordan', first: 'Jordan', neighborhood: 'Harlem', status: 'new-owner', dogId: 'd-pickles', joinedOn: addDays(today, -6) },
      { id: 'o-priya', first: 'Priya', neighborhood: 'Upper West Side', status: 'new-owner', dogId: 'd-lola', joinedOn: addDays(today, -150) },
      { id: 'o-sam', first: 'Sam', neighborhood: 'East Harlem', status: 'thinking', dogId: null, joinedOn: addDays(today, -2) },
    ],
    dogs: [
      { id: 'd-pickles', name: 'Pickles', breed: 'Terrier mix', ageMonths: 3, adoptedOn: addDays(today, -6), from: 'ACC Manhattan' },
      { id: 'd-lola', name: 'Lola', breed: 'Beagle mix', ageMonths: 4, adoptedOn: addDays(today, -150), from: 'A rescue group' },
    ],
    popUps: [
      { id: 'p-1', date: sat1, start: '10:00', end: '13:00', place: 'ACC Manhattan', address: '326 E 110th St', slots: slots(10, 6), partnerIds: ['pa-insurer', 'pa-food'] },
      { id: 'p-2', date: sat2, start: '09:00', end: '12:00', place: 'Partner clinic, Amsterdam Ave', address: 'Amsterdam Ave at W 104th St', slots: slots(9, 6), partnerIds: ['pa-store'] },
      { id: 'p-3', date: sun3, start: '11:00', end: '14:00', place: 'Partner clinic, Park Slope', address: '7th Ave at 9th St, Brooklyn', slots: slots(11, 6), partnerIds: ['pa-food'] },
      { id: 'p-4', date: sat4, start: '10:00', end: '13:00', place: 'ACC Manhattan', address: '326 E 110th St', slots: slots(10, 6), partnerIds: ['pa-insurer', 'pa-store'] },
    ],
    bookings: [
      { id: 'b-jordan', ownerId: 'o-jordan', popUpId: 'p-1', kind: 'first-sniff', slot: '10:00', status: 'booked' },
      { id: 'b-priya', ownerId: 'o-priya', popUpId: 'p-1', kind: 'visit', slot: null, status: 'booked' },
      { id: 'b-sam', ownerId: 'o-sam', popUpId: 'p-1', kind: 'visit', slot: null, status: 'booked' },
    ],
    plans: [],
    messages: [],
    people: [
      { id: 'pe-priya', first: 'Priya', dog: 'Lola, 9 months', neighborhood: 'Upper West Side', note: 'Met at the October pop-up. Lola loves other puppies.' },
      { id: 'pe-marcus', first: 'Marcus', dog: 'Bean, 10 years', neighborhood: 'Manhattan Valley', note: 'Ten years of dogs. Runs the Sunday walk group from the pop-up.' },
      { id: 'pe-jordan', first: 'Jordan', dog: 'Pickles, 3 months', neighborhood: 'Harlem', note: 'Adopted last week. First Sniff on Saturday too.' },
    ],
    recommendations: [
      { id: 'r-1', kind: 'Vet', name: 'Riverside Vet Group', area: 'W 96th St', by: 'pe-marcus', note: 'Explains every charge before they do it. Ten years with them.' },
      { id: 'r-2', kind: 'Groomer', name: 'Shear Joy', area: 'W 104th St', by: 'pe-priya', note: 'Patient with nervous puppies. Lola goes every six weeks.' },
      { id: 'r-3', kind: 'Walker', name: 'Ines R.', area: 'Upper West Side', by: 'pe-marcus', note: 'Walks Bean on weekdays. Sends a photo every walk.' },
      { id: 'r-4', kind: 'Trainer', name: 'Hudson Pup School', area: 'Riverside Park', by: 'pe-priya', note: 'Group puppy class on Sunday mornings. Lola passed in four weeks.' },
    ],
    chat: [
      { id: 'c-1', by: 'pe-marcus', at: `${addDays(today, -3)}T08:10`, text: 'Sunday walk, 8 a.m., Riverside Park at 103rd. New puppies welcome, we go slow.' },
      { id: 'c-2', by: 'pe-priya', at: `${addDays(today, -3)}T08:45`, text: 'Lola and I will be there!' },
    ],
    secondLooks: [
      {
        id: 's-priya',
        ownerId: 'o-priya',
        createdAt: `${addDays(today, -1)}T18:20`,
        dogName: 'Lola',
        clinic: 'Her regular clinic, Upper West Side',
        problem: 'Lola has been skipping on her back left leg now and then for three weeks.',
        findings: 'Exam: the left kneecap slips out of place and back on its own (grade 2 luxating patella). No pain when the leg is handled. The X-rays show no arthritis.',
        files: ['Exam notes (PDF)', 'X-rays of both knees, 4 views'],
        options: [
          { id: 'A', what: 'Knee surgery to keep the kneecap in place', price: 3800, note: 'Booked for next week' },
          { id: 'B', what: 'Exercises, a weight check and a recheck in 8 weeks', price: 240, note: 'Surgery later only if it gets worse' },
        ],
        note: 'They said surgery soon. Is it needed now?',
        record: [
          `Lola, beagle mix, adopted at 4 months from a rescue group on ${fmtShort(addDays(today, -150))}`,
          `First Sniff at the pop-up on ${fmtShort(addDays(today, -145))} with Ana R.: core vaccines, microchip, dog license`,
          'Both boosters given on time',
          "Ana's note: healthy and playful, no limp at the time",
        ],
        sample: {
          fits: 'ask',
          prices: 'normal',
          firstStep: 'B',
          questions: ['At grade 2 with no pain, can we try exercises and a recheck first?', 'What would you need to see at the recheck to recommend surgery?'],
          text: 'The exam and the X-rays fit a kneecap that slips now and then, with no pain and no arthritis. At this stage many vets try exercises and a recheck before surgery. The surgery price is normal for New York.',
        },
        status: 'open',
      },
    ],
    partners: [
      { id: 'pa-insurer', name: 'Steady Paw Insurance (example)', kind: 'Pet insurer', offer: 'Accident-and-illness quotes for new puppies', tableFee: 250 },
      { id: 'pa-food', name: 'Good Bowl Food Co. (example)', kind: 'Dog food brand', offer: 'Puppy food samples and portion advice', tableFee: 200 },
      { id: 'pa-store', name: 'Corner Pet Supply (example)', kind: 'Pet store', offer: 'A first-week starter list, priced', tableFee: 150 },
    ],
    quotes: [],
  }
  return db
}

// ---------- persistence and subscriptions ----------
let db: Db = load()
const listeners = new Set<() => void>()

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Db
      if (parsed.version === VERSION) return parsed
    }
  } catch {
    /* private mode or bad data: start from the seed */
  }
  return seed()
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    /* storage refused: the session still works in memory */
  }
}

function emit() {
  for (const l of listeners) l()
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return
    db = load()
    emit()
  })
}

function update(fn: (d: Db) => Db) {
  db = fn(db)
  save()
  emit()
}

export function useDb(): Db {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => db,
  )
}

export const getDb = () => db

// ---------- reading helpers ----------
export const you = (d: Db) => d.owners.find((o) => o.isYou) ?? null
export const dogOf = (d: Db, owner: Owner | null) => (owner?.dogId ? d.dogs.find((g) => g.id === owner.dogId) ?? null : null)
export const planOf = (d: Db, ownerId: Id) => d.plans.find((p) => p.ownerId === ownerId) ?? null
export const today = (d: Db) => d.now.slice(0, 10)
export const upcomingPopUps = (d: Db) => d.popUps.filter((p) => p.date >= today(d)).sort((a, b) => a.date.localeCompare(b.date))
export const bookingsAt = (d: Db, popUpId: Id) => d.bookings.filter((b) => b.popUpId === popUpId)
export const freeUntil = (dog: Dog | null) => (dog?.adoptedOn ? addDays(dog.adoptedOn, FREE_WINDOW_DAYS) : null)
export const takenSlots = (d: Db, popUpId: Id) => d.bookings.filter((b) => b.popUpId === popUpId && b.slot).map((b) => b.slot as string)
export const ownerName = (d: Db, id: Id) => d.owners.find((o) => o.id === id)?.first ?? 'An owner'
export const personName = (d: Db, id: Id) => d.people.find((p) => p.id === id)?.first ?? (id === 'you' ? 'You' : 'Someone')
export const CUSHION_ITEM = 'Emergency cushion'
/** The plan's monthly emergency cushion, in dollars; 0 when the owner chose none. */
export const cushionMonthly = (plan: Plan | null) => plan?.items.find((i) => i.item === CUSHION_ITEM)?.amount ?? 0
export const cushionSaved = (d: Db, plan: Plan | null) => {
  const months = plan ? Math.max(0, Math.floor(daysBetween(plan.madeOn, today(d)) / 30)) : 0
  return months * cushionMonthly(plan)
}
/** What PawPop knows about an owner's dog, as shared with an independent vet when the owner asks for a second look. */
export function recordOf(d: Db, ownerId: Id): string[] {
  const owner = d.owners.find((o) => o.id === ownerId) ?? null
  const dog = dogOf(d, owner)
  if (!dog) return []
  const plan = planOf(d, ownerId)
  const lines = [`${dog.name}, ${dog.breed.toLowerCase()}, adopted at ${dog.ageMonths} months from ${dog.from}${dog.adoptedOn ? ` on ${fmtShort(dog.adoptedOn)}` : ''}`]
  if (!plan) return [...lines, 'No First Sniff yet, so only the shelter papers']
  lines.push(`First Sniff on ${fmtShort(plan.madeOn)} with ${plan.by}: ${plan.done.join(', ').toLowerCase()}`)
  for (const i of plan.items.filter((x) => !x.monthly && x.date && /vaccine|booster|spay|neuter/i.test(x.item))) {
    lines.push(`${i.item} on ${fmtShort(i.date ?? '')}: ${i.paid ? 'done' : 'not yet'}`)
  }
  if (plan.note) lines.push(`${plan.by.split(' ')[0]}'s note: ${plan.note}`)
  return lines
}
/** The Birthday Sniff opens a month before the first year with the dog ends. */
export const birthdayOpen = (d: Db, dog: Dog | null) => !!dog?.adoptedOn && daysBetween(dog.adoptedOn, today(d)) >= 335

// ---------- actions ----------
export function resetDemo() {
  update(() => seed())
}

export function joinAsYou(input: { first: string; neighborhood: string; status: OwnerStatus; dog?: Omit<Dog, 'id'> }) {
  update((d) => {
    const dogId = input.dog ? newId('d') : null
    const owner: Owner = { id: 'o-you', first: input.first, neighborhood: input.neighborhood, status: input.status, dogId, joinedOn: today(d), isYou: true }
    const welcome: Message = {
      id: newId('m'),
      ownerId: 'o-you',
      at: d.now,
      from: 'PawPop',
      kind: 'pawpop',
      body: input.status === 'thinking'
        ? 'Welcome to PawPop. Come to a pop-up before you decide, to meet dogs and their owners and see what a dog really costs.'
        : `Welcome, and congratulations on ${input.dog?.name}. First Sniff is free in ${input.dog?.name}'s first 30 days, so pick a time at the next pop-up.`,
    }
    return {
      ...d,
      owners: [...d.owners.filter((o) => !o.isYou), owner],
      dogs: input.dog && dogId ? [...d.dogs, { ...input.dog, id: dogId }] : d.dogs,
      messages: [...d.messages.filter((m) => m.ownerId !== 'o-you'), welcome],
      bookings: d.bookings.filter((b) => b.ownerId !== 'o-you'),
      plans: d.plans.filter((p) => p.ownerId !== 'o-you'),
      secondLooks: d.secondLooks.filter((s) => s.ownerId !== 'o-you'),
      quotes: d.quotes.filter((q) => q.ownerId !== 'o-you'),
    }
  })
}

export function adoptNow(dog: Omit<Dog, 'id'>) {
  update((d) => {
    const dogId = newId('d')
    return {
      ...d,
      owners: d.owners.map((o) => (o.isYou ? { ...o, status: 'new-owner', dogId } : o)),
      dogs: [...d.dogs, { ...dog, id: dogId }],
      messages: [...d.messages, { id: newId('m'), ownerId: 'o-you', at: d.now, from: 'PawPop', kind: 'pawpop', body: `Congratulations on ${dog.name}. First Sniff is free in ${dog.name}'s first 30 days, so pick a time at the next pop-up.` }],
    }
  })
}

export function book(ownerId: Id, popUpId: Id, kind: BookingKind, slot: string | null) {
  update((d) => {
    const p = d.popUps.find((x) => x.id === popUpId)
    const msg: Message | null = p && ownerId === 'o-you'
      ? {
          id: newId('m'),
          ownerId,
          at: d.now,
          from: 'PawPop',
          kind: 'pawpop',
          body: kind === 'visit'
            ? `See you ${fmtDay(p.date)} at ${p.place}, ${p.address}, from ${fmtTime(p.start)}.`
            : `${kind === 'first-sniff' ? 'First Sniff' : 'Birthday Sniff'} booked: ${fmtDay(p.date)} at ${slot ? fmtTime(slot) : fmtTime(p.start)}, ${p.place}, ${p.address}. Bring any shelter papers.`,
        }
      : null
    return {
      ...d,
      bookings: [...d.bookings.filter((b) => !(b.ownerId === ownerId && b.popUpId === popUpId)), { id: newId('b'), ownerId, popUpId, kind, slot, status: 'booked' }],
      messages: msg ? [...d.messages, msg] : d.messages,
    }
  })
}

export function cancelBooking(bookingId: Id) {
  update((d) => ({ ...d, bookings: d.bookings.filter((b) => b.id !== bookingId) }))
}

export function checkIn(bookingId: Id) {
  update((d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === bookingId ? { ...b, status: 'checked-in' } : b)) }))
}

/** The plan template a vet tech starts from at First Sniff (the prototype's illustrative NYC prices). */
export function planTemplate(visitDay: string, adoptedOn: string | null): PlanItem[] {
  const base = adoptedOn ?? visitDay
  return [
    { id: newId('i'), item: 'Food and supplies', amount: 95, date: null, monthly: true, paid: false, noticeSent: false },
    { id: newId('i'), item: 'Flea, tick and heartworm', amount: 25, date: null, monthly: true, paid: false, noticeSent: false },
    { id: newId('i'), item: CUSHION_ITEM, amount: 40, date: null, monthly: true, paid: false, noticeSent: false },
    { id: newId('i'), item: 'Vaccine booster', amount: 30, date: addDays(visitDay, 21), monthly: false, paid: false, noticeSent: false },
    { id: newId('i'), item: 'Spay or neuter at the partner clinic', amount: 120, date: addDays(visitDay, 38), monthly: false, paid: false, noticeSent: false },
    { id: newId('i'), item: 'Second vaccine booster', amount: 30, date: addDays(visitDay, 120), monthly: false, paid: false, noticeSent: false },
    { id: newId('i'), item: 'Check-up at one year (Birthday Sniff)', amount: 85, date: addDays(base, 365), monthly: false, paid: false, noticeSent: false },
  ]
}

export const planYearTotal = (items: PlanItem[]) => items.reduce((sum, i) => sum + (i.monthly ? i.amount * 12 : i.amount), 0)
export const planMonthly = (items: PlanItem[]) => Math.round(planYearTotal(items) / 12)

export function handOverPlan(bookingId: Id, plan: Omit<Plan, 'madeOn' | 'ownerId'>) {
  update((d) => {
    const b = d.bookings.find((x) => x.id === bookingId)
    if (!b) return d
    const dog = dogOf(d, d.owners.find((o) => o.id === b.ownerId) ?? null)
    return {
      ...d,
      bookings: d.bookings.map((x) => (x.id === bookingId ? { ...x, status: 'done' } : x)),
      plans: [...d.plans.filter((p) => p.ownerId !== b.ownerId), { ...plan, ownerId: b.ownerId, madeOn: today(d) }],
      messages: [
        ...d.messages,
        {
          id: newId('m'),
          ownerId: b.ownerId,
          at: d.now,
          from: plan.by,
          kind: 'pawpop',
          body: `${dog?.name ?? 'Your dog'}'s first-year plan is in the app. It comes to ${money(planYearTotal(plan.items))} for the year, about ${money(planMonthly(plan.items))} a month, and we'll text you a week before every known cost.`,
        },
      ],
    }
  })
}

export function completeBirthday(bookingId: Id, by: string) {
  update((d) => {
    const b = d.bookings.find((x) => x.id === bookingId)
    if (!b) return d
    const dog = dogOf(d, d.owners.find((o) => o.id === b.ownerId) ?? null)
    return {
      ...d,
      bookings: d.bookings.map((x) => (x.id === bookingId ? { ...x, status: 'done' } : x)),
      plans: d.plans.map((p) => (p.ownerId === b.ownerId ? { ...p, items: p.items.map((i) => (i.item.startsWith('Check-up at one year') ? { ...i, paid: true } : i)) } : p)),
      messages: [...d.messages, { id: newId('m'), ownerId: b.ownerId, at: d.now, from: by, kind: 'pawpop', body: `Happy first year, ${dog?.name ?? 'pup'}! The check-up and boosters are done. This year's new owners are here today, so come say hello.` }],
    }
  })
}

export function markPaid(ownerId: Id, itemId: Id) {
  update((d) => ({ ...d, plans: d.plans.map((p) => (p.ownerId === ownerId ? { ...p, items: p.items.map((i) => (i.id === itemId ? { ...i, paid: true } : i)) } : p)) }))
}

/** Sends a second look. The owner's consent is required; the dog's PawPop record is attached at this moment. */
export function requestSecondLook(input: Omit<SecondLook, 'id' | 'createdAt' | 'status' | 'record' | 'answer'>) {
  update((d) => ({
    ...d,
    secondLooks: [...d.secondLooks, { ...input, record: recordOf(d, input.ownerId), id: newId('s'), createdAt: d.now, status: 'open' }],
    messages: [...d.messages, {
      id: newId('m'),
      ownerId: input.ownerId,
      at: d.now,
      from: 'PawPop',
      kind: 'second-look',
      body: `Your estimate went to an independent vet who isn't paid by the clinic, with ${input.dogName}'s PawPop record and the files you shared.`,
    }],
  }))
}

/** The battery night from the board and the game, as an example second-look request with its own example reply. */
export const BATTERY_EXAMPLE: Omit<SecondLook, 'id' | 'ownerId' | 'createdAt' | 'status' | 'record' | 'answer' | 'dogName'> = {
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

export const PRICE_WORDS: Record<Answer['prices'], string> = { normal: 'normal for New York', high: 'high for New York', low: 'low for New York' }

export function answerSecondLook(id: Id, answer: Answer, by: string) {
  update((d) => {
    const s = d.secondLooks.find((x) => x.id === id)
    if (!s) return d
    const fit = answer.fits === 'fits' ? 'The estimate fits what the clinic found.' : 'There are questions worth asking before you say yes.'
    const step = answer.firstStep ? ` Ask about option ${answer.firstStep} first.` : ''
    const asks = answer.questions.length ? ` Take these to your vet: ${answer.questions.join(' ')}` : ''
    return {
      ...d,
      secondLooks: d.secondLooks.map((x) => (x.id === id ? { ...x, status: 'answered', answer: { ...answer, by, at: d.now } } : x)),
      messages: [...d.messages, {
        id: newId('m'),
        ownerId: s.ownerId,
        at: d.now,
        from: by,
        kind: 'second-look',
        body: `${by}'s second look on ${s.dogName}: ${fit} The prices are ${PRICE_WORDS[answer.prices]}.${step}${asks} The vet who examined ${s.dogName} makes the call with you.`,
      }],
    }
  })
}

export function askPeople(text: string) {
  update((d) => {
    const line: ChatLine = { id: newId('c'), by: 'you', at: d.now, text }
    const reply = peopleReply(text)
    return { ...d, chat: [...d.chat, line, { id: newId('c'), by: reply.by, at: d.now, text: reply.text }] }
  })
}

/** Owners nearby answer from what they have lived; anything medical goes to the vet tech at the next pop-up. */
function peopleReply(text: string): { by: Id; text: string } {
  const t = text.toLowerCase()
  if (/(vet|clinic|doctor)/.test(t)) return { by: 'pe-marcus', text: 'Riverside Vet Group on 96th, ten years with them. They explain every charge before they do it.' }
  if (/(groom|nail|bath)/.test(t)) return { by: 'pe-priya', text: 'Shear Joy on 104th! Very patient with nervous puppies.' }
  if (/(sleep|tired|eat|food|breakfast|appetite)/.test(t)) return { by: 'pe-priya', text: 'Lola slept all day the first month too. If it lasts, ask Ana at the pop-up on Saturday.' }
  if (/(walk|train|leash|bark|pull)/.test(t)) return { by: 'pe-marcus', text: 'Come on Sunday at 8, Riverside Park at 103rd. We go slow with new puppies.' }
  return { by: 'pe-marcus', text: 'Bring it to the pop-up on Saturday, Ana can look. We\'ll all be there.' }
}

export function requestQuote(partnerId: Id) {
  update((d) => ({ ...d, quotes: [...d.quotes, { id: newId('q'), ownerId: 'o-you', partnerId, at: d.now, status: 'asked' }] }))
}

export function sendQuote(id: Id, reply: string) {
  update((d) => {
    const q = d.quotes.find((x) => x.id === id)
    const partner = d.partners.find((p) => p.id === q?.partnerId)
    if (!q || !partner) return d
    return {
      ...d,
      quotes: d.quotes.map((x) => (x.id === id ? { ...x, status: 'sent', reply } : x)),
      messages: [...d.messages, { id: newId('m'), ownerId: q.ownerId, at: d.now, from: partner.name, kind: 'partner', body: `The quote you asked for: ${reply}` }],
    }
  })
}

export function addPopUp(p: Omit<PopUp, 'id'>) {
  update((d) => ({ ...d, popUps: [...d.popUps, { ...p, id: newId('p') }] }))
}

export function togglePartner(popUpId: Id, partnerId: Id) {
  update((d) => ({
    ...d,
    popUps: d.popUps.map((p) => (p.id === popUpId ? { ...p, partnerIds: p.partnerIds.includes(partnerId) ? p.partnerIds.filter((x) => x !== partnerId) : [...p.partnerIds, partnerId] } : p)),
  }))
}

// ---------- the demo clock ----------
/** Moves the clock to `iso`, delivering every heads-up text that falls due on the way: a week before each dated
 * cost, and on the first of each month the month's recurring costs. */
export function setClock(iso: string) {
  update((d) => {
    if (iso <= d.now) return { ...d, now: iso }
    const messages = [...d.messages]
    const plans = d.plans.map((p) => {
      const dog = dogOf(d, d.owners.find((o) => o.id === p.ownerId) ?? null)
      const name = dog?.name ?? 'Your dog'
      const items = p.items.map((i) => {
        if (i.monthly || !i.date || i.noticeSent) return i
        const due = `${addDays(i.date, -7)}T09:00`
        if (due > iso) return i
        messages.push({ id: newId('m'), ownerId: p.ownerId, at: due < d.now ? d.now : due, from: 'PawPop', kind: 'heads-up', body: `Heads-up: ${name}'s ${i.item.toLowerCase()} is on ${fmtShort(i.date)}. ${money(i.amount)}, already in your plan.` })
        return { ...i, noticeSent: true }
      })
      // The first of each month between the old and the new time: the month's recurring costs.
      const monthly = p.items.filter((i) => i.monthly)
      let cursor = toDate(d.now.slice(0, 10))
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
      while (isoDate(cursor) <= iso.slice(0, 10)) {
        if (isoDate(cursor) > p.madeOn) {
          messages.push({
            id: newId('m'),
            ownerId: p.ownerId,
            at: `${isoDate(cursor)}T09:00`,
            from: 'PawPop',
            kind: 'heads-up',
            body: `This month in ${name}'s plan: ${monthly.map((i) => `${i.item.toLowerCase()} ${money(i.amount)}`).join(', ')}. ${money(monthly.reduce((s, i) => s + i.amount, 0))} in all.`,
          })
        }
        cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
      }
      return { ...p, items }
    })
    return { ...d, now: iso, plans, messages }
  })
}

export const advanceDays = (days: number) => setClock(addDays(getDb().now, days))
