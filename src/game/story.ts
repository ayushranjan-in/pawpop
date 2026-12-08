// The story of the PawPop game: the same dog's first year in New York, lived twice. Part 1 is the year on your
// own; part 2 is the same year with PawPop. Every part of PawPop shown is in `PawPop - The Project.docx`, and every
// number is the doc's or the prototype's (src/data.ts); people, prices and places are illustrative. The design and
// its reasons (including the course's own warning against "gamification": no score, no collectible rewards) are in
// docs/game-design.md. Dogs never speak; every line belongs to a person. `{name}` is replaced by the dog's name.

export type Part = 'alone' | 'pawpop'
export type PersonId = 'priya' | 'marcus' | 'ana' | 'drlee'
export type StampId = 'first-sniff' | 'birthday-sniff'

export type Person = { id: PersonId; name: string; initial: string; note: string }

export const PEOPLE: Record<PersonId, Person> = {
  priya: { id: 'priya', name: 'Priya and Lola', initial: 'P', note: 'Lola is the same age as your dog. They live on your block.' },
  marcus: { id: 'marcus', name: 'Marcus and Bean', initial: 'M', note: 'Ten years of dogs. Runs the Sunday walk group.' },
  ana: { id: 'ana', name: 'Ana R.', initial: 'A', note: 'Licensed vet tech. Did your First Sniff.' },
  drlee: { id: 'drlee', name: 'Dr. Lee', initial: 'L', note: 'Independent vet. Not paid by any clinic.' },
}

export type Effects = {
  /** Change to how the owner feels, 0 (overwhelmed) to 100 (calm). */
  calm?: number
  /** Money spent. `surprise: true` counts it as a cost nobody warned you about. */
  spend?: number
  surprise?: boolean
  people?: PersonId[]
  stamp?: StampId
  /** Keep (true) or drop (false) the plan's $40 a month emergency cushion. */
  cushion?: boolean
  /** Whether the core vaccines were done on time. */
  vaccinated?: boolean
}

export type Option = {
  label: string
  /** The Ask button: the same button in both parts. On your own it opens a search; with PawPop it reaches people. */
  ask?: boolean
  /** Ten contradicting search results, shown when the Ask button opens a search. */
  answers?: boolean
  result: string
  /** Who says the result, if a person does. */
  who?: string
  effects?: Effects
  /** Only open once you have people to ask. */
  needsPeople?: boolean
  /** The honest answer is "not this one": show the result, then ask again. */
  retry?: boolean
}

export type ShopItem = { label: string; cost: number; text?: string }

/** A picture-less header for moments with no fitting photo: a big time or place over a small line ({name} allowed). */
export type Panel = { big: string; small: string; dark?: boolean }

type StepBase = { panel?: Panel; onlyIf?: 'aloneUnvaccinated'; mark?: number }

export type Step = StepBase &
  (
    /** `auto`: the scene moves on by itself after this many milliseconds (tapping the button skips the wait). */
    | { kind: 'scene'; time?: string; text: string; who?: string; quote?: string; effects?: Effects; button?: string; auto?: number }
    | { kind: 'choice'; time?: string; text: string; options: Option[] }
    /** Every item is paid with one button, `all`. */
    | { kind: 'shop'; text: string; items: ShopItem[]; all: string; surprise: boolean; after: string; afterEffects?: Effects }
    | { kind: 'vet' }
  )

export type Scene = {
  id: string
  part: Part
  title: string
  /** Where the scene sits in the year, in months from adoption day, for the waveline at the end. */
  x: number
  photo?: string
  /** A short silent clip that loops in place of the photo; the photo stays as its poster and on the path map. */
  video?: string
  panel?: Panel
  onlyIf?: 'unvaccinated'
  steps: Step[]
}

/** The cushion saved by the crisis night (Dec to Feb), as in the prototype. */
export const CUSHION_SAVED = 120

export const VET_OPTIONS = [
  { id: 'A', what: 'Remove it with a scope', price: 1400, note: 'No surgery. Home tonight.' },
  { id: 'B', what: 'Surgery, one night', price: 2900, note: "If the scope can't reach it." },
  { id: 'C', what: 'Fluids, X-ray again in 12 hours', price: 450, note: 'Only if it can pass safely.' },
] as const

/** The second look reads the dog's record and the clinic's own findings; it checks the estimate and never replaces
 * the vet who examined the dog, who decides with the owner. */
export const SECOND_LOOK = {
  who: "With your OK, Dr. Lee, an independent vet who isn't paid by this clinic, gets {name}'s record from First Sniff along with the clinic's X-ray and notes.",
  verdict: 'The scope fits what the X-ray shows.',
  detail:
    "The battery is still in the stomach, where a scope can reach it, and surgery only makes sense if the scope fails. A battery can burn the stomach lining, so waiting isn't safe. The prices are normal for New York clinics.",
  questions: ["If the scope can't reach it, do you go straight to surgery tonight?", 'Will you check the stomach lining once the battery is out?'],
  decides: 'The vet who examined {name} still makes the call with you.',
  backstage: 'Dr. Lee is paid a flat fee for each second look and earns the same whatever you choose.',
}

/** What a search returns when a new owner asks the internet alone. */
export const TEN_ANSWERS = [
  ['Forum', 'Totally normal. Puppies sleep 18 hours a day.'],
  ['Blog', 'Skipping a meal can mean parasites. See a vet.'],
  ['Video', 'Switch the food right away.'],
  ['Q&A site', 'Never switch food suddenly.'],
  ['Forum', "It's stress from the move. Give it a week."],
  ['Forum', 'Mine did this and it was nothing.'],
  ['Forum', 'Mine did this and it was serious.'],
  ['Blog', 'Try plain rice and chicken.'],
  ['Q&A site', "Don't give rice."],
  ['Video', 'Watch for 48 hours, then decide.'],
] as const

const BATTERY_NIGHT = '{name} is chewing something on the floor. The TV remote is open. The battery is gone.'

export const SCENES: Scene[] = [
  // Part 1: the year on your own.
  {
    id: 'adoption-alone',
    part: 'alone',
    title: 'Adoption day',
    x: 0,
    photo: 'scene-1.jpg',
    video: 'walk-home.mp4',
    steps: [
      {
        kind: 'scene',
        time: 'Sat, Nov 22 · a shelter in Manhattan',
        text: 'You adopt {name}, a four-month-old beagle, and promise to do this right.',
        effects: { calm: 15 },
        button: 'Take {name} home',
        auto: 3000,
      },
      {
        kind: 'shop',
        text: '{name} needs everything tonight, and nobody told you what to buy or what it costs.',
        all: 'Buy everything',
        surprise: true,
        items: [
          { label: 'Food', cost: 40 },
          { label: 'Crate', cost: 70 },
          { label: 'Bed', cost: 55 },
          { label: 'Leash and harness', cost: 35 },
          { label: 'Toys', cost: 20 },
        ],
        after: 'Day one cost $220, and you have no idea what the month will cost.',
      },
    ],
  },
  {
    id: 'normal-alone',
    part: 'alone',
    title: 'Is this normal?',
    x: 0.5,
    panel: { big: 'Week 2', small: 'At home' },
    steps: [
      {
        kind: 'choice',
        text: '{name} sleeps most of the day and skipped breakfast. Is that normal?',
        options: [
          { label: 'Ask', ask: true, answers: true, result: '"You Google one question and somehow end up with ten completely different answers." That is how a new owner we interviewed put it.', effects: { calm: -15 } },
          { label: 'Wait and see', result: 'You watch {name} all evening and sleep badly. By morning, breakfast is gone. You will never know if anything was wrong.', effects: { calm: -10 } },
        ],
      },
    ],
  },
  {
    id: 'vaccines-alone',
    part: 'alone',
    title: 'The booster',
    x: 1,
    panel: { big: 'Week 4', small: 'With {name} · the shelter folder' },
    steps: [
      {
        kind: 'choice',
        // Shelter dogs come home with their first shots and a chip; the booster after them is the one nobody reminds you about.
        text: 'The shelter folder says {name}\'s booster was due last week. Nothing reminded you, and rent is due.',
        options: [
          { label: 'Book it now', result: 'One more appointment across town, about $120.', effects: { spend: 120, vaccinated: true, calm: -2 } },
          { label: 'Next month, rent first', result: 'Money is tight this month. Most owners would understand.', effects: { vaccinated: false, calm: -5 } },
        ],
      },
    ],
  },
  {
    id: 'parvo',
    part: 'alone',
    title: 'A scare',
    x: 2,
    onlyIf: 'unvaccinated',
    panel: { big: 'Month 2', small: 'With {name} · the emergency clinic', dark: true },
    steps: [
      {
        kind: 'scene',
        text: '{name} is vomiting and won\'t eat. The emergency clinic says it is parvovirus, the deadly puppy virus the booster protects against. A hospital stay costs $1,500 to $5,000.',
        effects: { calm: -30, spend: 3000, surprise: true },
        mark: 2,
        button: 'Stay with {name}',
      },
      {
        kind: 'scene',
        text: 'Four days later, {name} pulls through and comes home. The vaccines would have cost $60 to $180.',
        effects: { calm: 10, vaccinated: true },
      },
    ],
  },
  {
    id: 'crisis-alone',
    part: 'alone',
    title: 'The battery night',
    x: 3.5,
    photo: 'battery-night.jpg',
    video: 'battery-night.mp4',
    panel: { big: '9:04 p.m.', small: 'At home', dark: true },
    steps: [
      { kind: 'scene', time: 'Tue, Mar 3 · 9:04 p.m.', text: BATTERY_NIGHT, effects: { calm: -25 }, mark: 3.3, button: 'What do you do?' },
      {
        kind: 'choice',
        text: 'You need to know how bad this is, now.',
        options: [
          { label: 'Ask', ask: true, result: 'You get ten answers. Some say wait, and one says it\'s an emergency. Twenty minutes are gone, and you go anyway.', effects: { calm: -10 } },
          { label: 'Call everyone you know', result: 'You call six people. Two don\'t pick up. One says go to the emergency room. You go.', effects: { calm: -5 } },
        ],
      },
      {
        kind: 'choice',
        panel: { big: '10:30 p.m.', small: 'The emergency clinic', dark: true },
        text: 'The X-ray shows the battery in {name}\'s stomach. The estimate is surgery and one night in the hospital for $2,900, and nobody mentions anything else.',
        options: [
          {
            label: 'Say yes and put it on a card',
            result: '{name} is fine after a night in the hospital. You will be paying off the card for months. Nobody mentioned the scope that might have cost half as much, and that is common. 73% of owners who said no to care over cost were never offered a cheaper option.',
            effects: { spend: 2900, surprise: true, calm: -10 },
          },
          {
            label: 'Find a second opinion',
            retry: true,
            result: 'Another emergency clinic would charge a few hundred dollars just to look, and it is almost midnight. A couple we interviewed said a second opinion can cost "hundreds and hundreds of dollars."',
            effects: { calm: -5 },
          },
          {
            label: 'Say no and wait it out',
            retry: true,
            who: 'The emergency vet',
            result: 'I wouldn\'t wait. A battery can burn the stomach lining within hours.',
            effects: { calm: -5 },
          },
        ],
      },
    ],
  },
  {
    id: 'alone-end',
    part: 'alone',
    title: 'The year, on your own',
    x: 12,
    panel: { big: 'Month 12', small: 'On your own' },
    steps: [
      {
        kind: 'scene',
        text: '{name} is home and well, and you did your best on your own. Most owners face these moments by themselves. In a year, 52% of US owners skipped or declined recommended vet care, 71% of them because of cost.',
        effects: { calm: 20 },
        button: 'Rewind to adoption day',
      },
    ],
  },

  // Part 2: the same year with PawPop.
  {
    id: 'adoption',
    part: 'pawpop',
    title: 'Adoption day',
    x: 0,
    photo: 'scene-1.jpg',
    video: 'adoption-counter.mp4',
    steps: [
      {
        kind: 'choice',
        time: 'Sat, Nov 22 · ACC Manhattan',
        text: 'You adopt {name} again. At the counter, the counselor hands you a PawPop card.',
        options: [
          {
            label: 'Book First Sniff with the code',
            who: 'The adoption counselor',
            result: '"First Sniff is free in {name}\'s first 30 days. You\'re booked for this Saturday, Dec 5, at 10:30, right here."',
            effects: { calm: 5 },
          },
          {
            label: 'Remind me next week',
            who: 'A text from PawPop, Nov 29',
            result: '"Saturday\'s pop-up at ACC Manhattan still has spots. {name}\'s free First Sniff window ends Dec 22." You book on the spot.',
          },
        ],
      },
    ],
  },
  {
    id: 'popup',
    part: 'pawpop',
    title: 'The pop-up',
    x: 0.45,
    photo: 'scene-2.jpg',
    video: 'popup-play-pen.mp4',
    steps: [
      {
        kind: 'choice',
        time: 'Sat, Dec 5, 10 a.m. · the shelter courtyard',
        text: '{name} runs off to play with the other new dogs. What do you do?',
        options: [
          {
            label: 'Talk to the owners next to you',
            result: 'Priya\'s dog Lola is the same age as {name}, and they live on your block. Marcus runs a Sunday walk group and adds you to the chat.',
            effects: { people: ['priya', 'marcus'], calm: 5 },
          },
          {
            label: 'Stay on your phone',
            result: 'Priya comes over anyway: her dog Lola has decided {name} is her best friend. She lives on your block and adds you to Marcus\'s walk group chat.',
            effects: { people: ['priya', 'marcus'], calm: 2 },
          },
        ],
      },
      {
        kind: 'scene',
        text: 'An insurer has a table here, with a clear label: "Partner. Paid to be here."',
        who: 'The PawPop host',
        quote: 'Partners can pay to be present. They can never pay to be recommended.',
        button: 'Go to First Sniff',
      },
    ],
  },
  {
    id: 'sniff',
    part: 'pawpop',
    title: 'First Sniff',
    x: 0.5,
    photo: 'scene-3.jpg',
    video: 'first-sniff.mp4',
    steps: [
      {
        kind: 'scene',
        time: '30 minutes · free',
        text: 'Ana, a licensed vet tech, checks {name}. The core vaccines, the microchip and the dog license are done on the spot. She stamps your card.',
        who: 'Ana R., licensed vet tech',
        quote: 'Let\'s map out what {name}\'s first year will cost, so nothing surprises you.',
        effects: { people: ['ana'], stamp: 'first-sniff', vaccinated: true, calm: 5 },
      },
      {
        kind: 'choice',
        text: '{name}\'s first year comes to $2,185, about $182 a month, and Ana makes you one promise: "We\'ll text you a week before every known cost." The plan also holds $40 a month as an emergency cushion. Keep it?',
        options: [
          { label: 'Keep the cushion', result: 'It sits there, growing, in case something goes wrong.', effects: { cushion: true } },
          { label: 'Spend that $40 on other things', result: 'That works for now. If something goes wrong, the whole bill comes from your own pocket.', effects: { cushion: false } },
        ],
      },
    ],
  },
  {
    id: 'year',
    part: 'pawpop',
    title: 'Through the year',
    x: 2,
    photo: 'scene-4.jpg',
    video: 'reminder-text.mp4',
    steps: [
      {
        kind: 'scene',
        onlyIf: 'aloneUnvaccinated',
        time: 'Month 2',
        text: 'There is no parvo scare this year, because a text reminded you of the booster. The vaccines cost $60 to $180, and last time the hospital stay cost $1,500 to $5,000.',
      },
      {
        kind: 'choice',
        time: 'Week 6',
        text: '{name} sleeps most of the day and skipped breakfast. Is that normal?',
        options: [
          {
            label: 'Ask',
            ask: true,
            needsPeople: true,
            who: 'Marcus, in the walk group chat',
            result: '"Bean slept all day the first month too. Mention it at the check-up if it lasts." Owners we interviewed trust advice like this more than five stars online.',
            effects: { calm: 3 },
          },
          { label: 'Wait and see', result: 'Breakfast is gone by morning. Next time, you ask the walk group.', effects: { calm: -3 } },
        ],
      },
      {
        kind: 'shop',
        text: 'The months go by, and the texts Ana promised arrive.',
        all: 'Pay all three',
        surprise: false,
        items: [
          { label: 'Booster shot', cost: 30, text: 'Dec 12: {name}\'s booster is due Dec 19. $30, already in your plan.' },
          { label: 'Spay', cost: 120, text: 'Jan 5: the spay at the partner clinic is on Jan 12. $120, in your plan.' },
          { label: 'Flea, tick and heartworm', cost: 25, text: 'Feb 1: time to refill the flea, tick and heartworm meds. $25, in your plan.' },
        ],
        after: 'Every cost arrived with the text Ana promised, and none of them was a surprise.',
        afterEffects: { calm: 3 },
      },
    ],
  },
  {
    id: 'crisis',
    part: 'pawpop',
    title: 'The battery night',
    x: 3.5,
    photo: 'battery-night.jpg',
    video: 'battery-night.mp4',
    panel: { big: '9:04 p.m.', small: 'At home', dark: true },
    steps: [
      // The same night still hurts with PawPop; the dip is shallower, not gone.
      { kind: 'scene', time: 'Tue, Mar 3 · 9:04 p.m.', text: BATTERY_NIGHT, effects: { calm: -40 }, mark: 3.3, button: 'What do you do?' },
      {
        kind: 'choice',
        text: 'You need to know how bad this is, now.',
        options: [
          {
            label: 'Ask',
            ask: true,
            needsPeople: true,
            who: 'Priya, 2 minutes later',
            result: '"Batteries are an emergency. Go to the partner clinic on Amsterdam, it\'s open till midnight. I\'ll meet you there."',
            effects: { calm: 10 },
          },
          { label: 'Call everyone you know', result: 'You call six people. Two don\'t pick up. Then Priya sees your message in the walk group and says: go to the partner clinic on Amsterdam.', effects: { calm: -5 } },
        ],
      },
      { kind: 'vet' },
    ],
  },
  {
    id: 'birthday',
    part: 'pawpop',
    title: 'Birthday Sniff',
    x: 12,
    photo: 'scene-6.jpg',
    video: 'birthday-sniff.mp4',
    steps: [
      {
        kind: 'scene',
        time: 'November · one year on',
        text: 'You\'re back at the pop-up for {name}\'s yearly check-up and boosters. It costs $85, already in your plan, and Ana stamps your card again.',
        effects: { stamp: 'birthday-sniff', spend: 85, calm: 10 },
      },
      {
        kind: 'choice',
        text: 'A nervous new owner with a tiny puppy asks you: "How did you find a vet you trust?"',
        options: [
          { label: 'Tell him about First Sniff and the walk group', result: '"That\'s what I was hoping someone would say." He books First Sniff for today.', effects: { calm: 5 } },
          { label: 'Tell him to check the online reviews', result: '"There are so many five-star places..." He looks lost, so you walk him to the First Sniff table.', effects: { calm: 2 } },
        ],
      },
      {
        kind: 'scene',
        text: 'A year ago you were the new owner. Now you are the one people ask.',
        button: 'See your year, twice',
      },
    ],
  },
]

export const ALONE = SCENES.filter((s) => s.part === 'alone')
export const WITH_PAWPOP = SCENES.filter((s) => s.part === 'pawpop')
