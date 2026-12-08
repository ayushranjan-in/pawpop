// Walks the PawPop system across its views in Brave (never Playwright's bundled Chromium) and screenshots each
// step: a new owner joins and books First Sniff; Ana's console (a second window of the same browser) sees the
// booking live; Ana hands over the plan and the owner sees it; the demo clock delivers the heads-up texts; the owner
// asks for a second look, Dr. Lee answers, the owner sees it; a partner quote goes and comes back; "Reset"
// brings back the example data. Fails on any page error, failed request or missing step.
// Usage: node scripts/system-walk.mjs [base url]. Output: snapshots/system/ (snapshots/ is gitignored).
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync } from 'node:fs'

const bravePath = [
  process.env.BRAVE_PATH,
  'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/usr/bin/brave-browser',
].find((p) => p && existsSync(p))
if (!bravePath) {
  console.error('Brave not found. Set BRAVE_PATH to the Brave executable.')
  process.exit(1)
}

const base = process.argv[2] ?? 'http://127.0.0.1:5173/'
const out = 'snapshots/system'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: bravePath, headless: true })
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()
const errors = []
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  p.on('response', (r) => r.status() >= 400 && errors.push(`${name}: ${r.status()} ${r.url()}`))
  p.on('dialog', (d) => d.accept())
}
watch(page, 'main')
let n = 0
const shot = async (p, name) => {
  await p.waitForTimeout(400)
  const file = `${out}/${String(++n).padStart(2, '0')}-${name}.png`
  await p.screenshot({ path: file, fullPage: true })
  console.log('saved', file)
}
const fail = (msg) => {
  throw new Error(msg)
}
const btn = (p, name) => p.getByRole('button', { name, exact: false }).first()
/** Waits up to 4 seconds for a locator to appear; fails with `msg` if it never does. */
const expect = async (locator, msg) => {
  try {
    await locator.first().waitFor({ timeout: 12000 })
  } catch {
    fail(msg)
  }
}
const view = async (p, label) => {
  await p.locator('.demo-views button', { hasText: label }).click()
  await p.waitForTimeout(200)
}

// The plain address opens the system (the earlier Maya-and-Miso site is retired).
await page.goto(base)
await expect(page.locator('.demo-bar'), 'the plain address does not open the PawPop system')
if (await page.getByText(/Maya|Miso/).count()) fail('the plain address still shows Maya or Miso')
await expect(page.locator('a.demo-game[href="#/play"]'), 'the system has no visible way into the game')

// Demo mode is on by default: the reel shows one scene per person; the presenter's next key steps through them.
await expect(page.locator('.reel-caption'), 'the demo reel is not playing on a first visit')
await shot(page, 'reel-owner')
await page.keyboard.press('ArrowRight')
await expect(page.locator('.reel-role', { hasText: 'Vet tech' }), 'the reel does not step to the vet tech')
await page.waitForTimeout(3200)
await shot(page, 'reel-vettech')
for (let k = 0; k < 4; k++) await page.keyboard.press('ArrowRight')
await expect(page.locator('.reel-role', { hasText: 'Independent vet' }), 'the reel does not reach the independent vet')
await page.waitForTimeout(2000)
await shot(page, 'reel-vet')
if (await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight + 4)) fail('a reel scene needs scrolling on a laptop screen')
await page.locator('.demo-toggle').click()
await expect(page.getByText("I'm thinking about getting a dog"), 'turning the demo off does not open the full app')

// A clean start: no saved data in this browser, demo mode off.
await page.goto(base + '#/app/owner/home')
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('pawpop-demo-mode', 'off') })
await page.reload()
await page.waitForLoadState('networkidle')
await shot(page, 'owner-join')

// 1. A new owner joins with their own dog and books First Sniff.
await btn(page, 'I just adopted a dog').click()
await page.getByLabel('Your first name').fill('Alex')
await btn(page, 'Continue').click()
await page.getByLabel('Name').fill('Biscuit')
await page.getByLabel('Breed or mix').fill('Beagle mix')
await btn(page, 'Join PawPop').click()
await shot(page, 'owner-home')
await page.locator('.o-tabs button', { hasText: 'Pop-ups' }).click()
await shot(page, 'owner-popups')
await page.locator('.o-slots button', { hasText: '10:30' }).first().click()
await expect(page.getByText('First Sniff at 10:30'), 'the First Sniff booking did not show on the owner side')
await shot(page, 'owner-booked')

// 2. Ana's console in a second window of the same browser sees the booking live.
const tablet = await context.newPage()
watch(tablet, 'tablet')
await tablet.bringToFront()
await tablet.goto(base + '#/app/vettech')
await tablet.waitForLoadState('networkidle')
await expect(tablet.locator('.st-row', { hasText: 'Biscuit' }), "Biscuit's booking is missing from Ana's console")
await shot(tablet, 'vettech-list')

// 3. Ana checks Biscuit in, does the care, hands over the plan.
await tablet.locator('.st-row', { hasText: 'Biscuit' }).click()
await btn(tablet, 'Check in').click()
for (const c of ['Core vaccines', 'Microchip', 'Dog license']) await tablet.getByLabel(c).check()
// The tally is live: the template's $2,185 becomes $2,245 when food goes from $95 to $100 a month.
await expect(tablet.locator('.st-tally-total', { hasText: '$2,185' }), 'the plan tally does not show the $2,185 template total')
await tablet.getByLabel('Food and supplies amount').fill('100')
await expect(tablet.locator('.st-tally-total', { hasText: '$2,245' }), 'the plan tally did not update when an amount changed')
await tablet.getByLabel('A note for the owner').fill('Healthy and curious. A little shy with bigger dogs, which is normal for a shelter puppy.')
await shot(tablet, 'vettech-visit')
await btn(tablet, 'Hand over the plan').click()
await shot(tablet, 'vettech-done')

// The owner's window updates through the storage event, without a reload. (A headless browser holds back
// rendering in a window that is not in front, so bring it forward first, as on a real screen.)
await page.bringToFront()
await page.waitForTimeout(500)
await page.locator('.o-tabs button', { hasText: 'Plan' }).click()
await expect(page.getByText("Biscuit's first year"), 'the plan did not reach the owner window')
await expect(page.locator('.o-big', { hasText: '$2,245' }), "the owner's plan does not carry Ana's edited total")
await shot(page, 'owner-plan')

// 4. The demo clock moves on and the heads-up texts arrive.
await btn(page, '+1 week').click()
await btn(page, '+1 month').click()
await page.locator('.o-bell').click()
await expect(page.locator('.o-sms-heads-up'), 'no heads-up texts after moving the clock')
await shot(page, 'owner-texts')

// 5. A second look: the owner sends the battery example with Biscuit's record and consent; Dr. Lee reads the record
// and the clinic's findings, answers with questions; the owner sees that the treating vet still decides.
await page.locator('.o-tabs button', { hasText: 'Home' }).click()
await page.getByText('Ask for a second look').click()
await btn(page, 'Fill in an example').click()
if (await btn(page, 'Send to an independent vet').isEnabled()) fail('a second look can be sent without the owner consenting to share the record')
await page.getByLabel(/Share Biscuit's record/).check()
await shot(page, 'owner-second-look-form')
await btn(page, 'Send to an independent vet').click()
await view(page, 'Independent vet')
// Lola's knee case carries its own example reply and nothing about a battery.
await page.locator('.st-row', { hasText: 'Lola' }).click()
await expect(page.getByText('luxating patella'), "Lola's case does not show the clinic's findings")
if (await page.locator('.st-detail', { hasText: /battery/i }).count()) fail("battery text appears on Lola's knee case")
await shot(page, 'vet-knee-case')
await page.locator('.st-row', { hasText: 'Biscuit' }).click()
await expect(page.getByText('First Sniff on'), "Biscuit's PawPop record did not travel with the request")
await btn(page, 'Fill in the example reply for this case').click()
await shot(page, 'vet-answering')
await btn(page, 'Send to the owner').click()
await view(page, 'Owner')
await page.locator('.o-tabs button', { hasText: 'Home' }).click()
await page.getByText('Ask for a second look').click()
await expect(page.getByText('Answered by Dr. Lee'), 'the second look answer did not reach the owner')
await expect(page.getByText('The vet who examined Biscuit makes the call with you.'), 'the answer does not say the treating vet decides')
await shot(page, 'owner-second-look-answered')

// 6. The people, the host's day, a partner quote.
await page.locator('.o-tabs button', { hasText: 'People' }).click()
await page.getByPlaceholder('Ask your people something').fill('Which groomer is good with nervous puppies?')
await btn(page, 'Ask').click()
await shot(page, 'owner-people')
await view(page, 'Pop-up host')
await shot(page, 'host')
await view(page, 'Owner')
await page.locator('.o-tabs button', { hasText: 'You' }).click()
await btn(page, 'Ask for a quote').click()
await view(page, 'Partner')
await page.getByPlaceholder('For example').first().fill('Accident-and-illness cover for Biscuit from $38 a month (example).')
await btn(page, 'Send the quote').click()
await shot(page, 'partner')
await view(page, 'Owner')
await page.locator('.o-bell').click()
await expect(page.locator('.o-sms-partner'), 'the partner quote did not reach the owner')

// 7. Reset brings back the example data.
await btn(page, 'Reset').click()
await page.waitForTimeout(300)
await expect(page.getByText("I'm thinking about getting a dog"), 'reset did not bring back the join screen')
await view(page, 'Vet tech')
if (await page.locator('.st-row', { hasText: 'Biscuit' }).count()) fail('reset left Biscuit in the console')

// The owner app on a phone.
const phone = await context.newPage()
watch(phone, 'phone')
await phone.setViewportSize({ width: 390, height: 844 })
await phone.goto(base + '#/app/owner/home')
await phone.waitForLoadState('networkidle')
await shot(phone, 'phone-join')

await browser.close()
if (errors.length) {
  console.error('Page errors:\n' + errors.join('\n'))
  process.exit(1)
}
console.log(`done: ${n} screenshots, every cross-view step passed, no page errors`)
