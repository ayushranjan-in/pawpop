// Plays the PawPop game ("a dog's first year, twice") from the splash to the end screen at phone width, through the
// Brave browser (never Playwright's bundled Chromium), and screenshots every step. It takes the branch where the
// vaccines wait in part 1, so the parvo scene and its part 2 callback are both played. Fails on any page error,
// failed request, or a step it cannot find. Usage: node scripts/game-walk.mjs [base url]
// Output goes to snapshots/game/ (snapshots/ is gitignored).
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
const out = 'snapshots/game'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: bravePath, headless: true })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`))
let n = 0
const shot = async (name) => {
  await page.waitForTimeout(450)
  const file = `${out}/${String(++n).padStart(2, '0')}-${name}.png`
  await page.screenshot({ path: file, fullPage: true })
  console.log('saved', file)
}
const click = async (text) => {
  const target = page.getByRole('button', { name: text }).first()
  await target.waitFor({ timeout: 4000 })
  await target.click()
}
const ask = async () => {
  await page.locator('.option-ask').first().waitFor({ timeout: 4000 })
  await page.locator('.option-ask').first().click()
}
const pay = async (items) => {
  for (const item of items) await page.locator('.shop-item', { hasText: item }).click()
}

await page.goto(base + '#/play')
await page.waitForLoadState('networkidle')
await page.waitForTimeout(1500)
await shot('splash')
await click('Start')
await click('Luna')
await shot('start')
await click('About $8,000')
await shot('alone-path')
await click('Start the year')

// Part 1: on your own
await shot('alone-adoption')
await click('Take Luna home')
await pay(['Food', 'Crate', 'Bed', 'Leash and harness', 'Toys'])
await shot('alone-day-one')
await click('Continue')
await shot('alone-normal')
await ask()
await shot('alone-ten-answers')
await click('Continue')
await click('Wait a month or two')
await click('Continue')
await shot('alone-parvo')
await click('Stay with Luna')
await click('Continue')
await shot('alone-battery-night')
await click('What do you do?')
await ask()
await click('Continue')
await shot('alone-er-estimate')
await click('Find a second opinion')
await click('Choose again')
await click('Say yes and put it on a card')
await shot('alone-er-paid')
await click('Continue')
await shot('alone-year-end')
await click('Rewind to adoption day')
await shot('rewind')
await click('Back to adoption day')
await shot('pawpop-path')
await click('Back to adoption day')

// Part 2: with PawPop
await shot('pawpop-adoption')
await click('Book First Sniff with the code')
await click('Continue')
await shot('pawpop-popup')
await click('Talk to the owners next to you')
await click('Continue')
await click('Go to First Sniff')
await shot('pawpop-first-sniff')
await click('Continue')
await shot('pawpop-plan')
await click('Continue')
await click('Keep the cushion')
await click('Continue')
await shot('pawpop-no-parvo')
await click('Continue')
await ask()
await shot('pawpop-ask-people')
await click('Continue')
await pay(['Booster shot', 'Spay', 'Flea, tick and heartworm'])
await shot('pawpop-heads-up-texts')
await click('Continue')
await shot('pawpop-battery-night')
await click('What do you do?')
await ask()
await click('Continue')
await shot('pawpop-options')
await click('Ask an independent vet for a second look first')
await shot('pawpop-second-look')
await page.locator('.vet-option', { hasText: 'Remove it with a scope' }).click()
await shot('pawpop-paid')
await click('Continue')
await shot('pawpop-birthday')
await click('Continue')
await click('Tell him about First Sniff and the walk group')
await click('Continue')
await click('See your year, twice')
await shot('end')

// A presenter's jumps straight to moments, with no play before them.
for (const id of ['crisis', 'end']) {
  await page.goto('about:blank')
  await page.goto(base + `#/play/${id}`)
  await page.waitForLoadState('networkidle')
  await shot(`jump-${id}`)
}

await browser.close()
if (errors.length) {
  console.error('Page errors:\n' + errors.join('\n'))
  process.exit(1)
}
console.log(`done: ${n} screenshots, no page errors`)
