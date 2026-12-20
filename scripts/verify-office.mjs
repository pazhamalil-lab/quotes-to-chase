import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const APP_URL = process.env.APP_URL ?? 'https://quotes-to-chase.vercel.app'
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const OUT = 'evidence'
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const context = await browser.newContext({ viewport: { width: 375, height: 812 } })
const page = await context.newPage()
const errors = []
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

await page.goto(APP_URL, { waitUntil: 'networkidle' })
await page.getByRole('heading', { name: 'Sign in' }).waitFor()
await page.screenshot({ path: `${OUT}/05-signin-375.png` })
console.log('sign-in at 375: rendered, no board rows visible ->', await page.locator('article.quote-row').count())

await page.getByRole('button', { name: 'Kestrel Cargo' }).click()
await page.getByText('Westgate Produce').waitFor({ timeout: 25000 })
await page.waitForTimeout(700)

const total = await page.locator('.total-figure').innerText()
const rows = await page.locator('article.quote-row').count()
const harbourlineVisible = await page.getByText('Pacific Fresh Produce').count()
const metrics = await page.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  innerWidth: window.innerWidth,
}))
console.log('office B total:', total)
console.log('office B rows:', rows)
console.log('office A client visible to B:', harbourlineVisible)
console.log('office B mobile metrics:', JSON.stringify(metrics))
await page.screenshot({ path: `${OUT}/06-kestrel-375.png`, fullPage: true })

await page.getByRole('button', { name: 'Sign out' }).click()
await page.getByRole('heading', { name: 'Sign in' }).waitFor({ timeout: 15000 })
console.log('sign out returns to sign-in:', await page.getByRole('heading', { name: 'Sign in' }).isVisible())
console.log('board rows after sign out:', await page.locator('article.quote-row').count())
console.log('console errors:', errors.length ? JSON.stringify(errors) : 'none')

await browser.close()
