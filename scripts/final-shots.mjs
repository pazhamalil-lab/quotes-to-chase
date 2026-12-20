import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const APP_URL = process.env.APP_URL ?? 'https://quotes-to-chase.vercel.app'
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const OUT = 'evidence'
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
const errors = []
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

await page.goto(APP_URL, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: 'Harbourline Freight' }).click()
await page.locator('article.quote-row').first().waitFor({ timeout: 25000 })
await page.waitForTimeout(900)

console.log('total:', await page.locator('.total-figure').innerText())
console.log('stats:', (await page.locator('.stat-value').allInnerTexts()).join(' / '))
console.log('rows:', await page.locator('article.quote-row').count())
console.log('old band rows:', await page.locator('.band-hot article.quote-row').count())
console.log('captured row present:', await page.getByText('Ironbark Timber').count())
await page.screenshot({ path: `${OUT}/07-final-board-1440.png`, fullPage: true })

await page.setViewportSize({ width: 375, height: 812 })
await page.waitForTimeout(600)
const metrics = await page.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  innerWidth: window.innerWidth,
  minTap: Math.min(...Array.from(document.querySelectorAll('.quote-row .btn')).map((b) => Math.round(b.getBoundingClientRect().height))),
}))
console.log('mobile metrics:', JSON.stringify(metrics))
await page.screenshot({ path: `${OUT}/08-final-board-375.png`, fullPage: true })
console.log('console errors:', errors.length ? JSON.stringify(errors) : 'none')

await browser.close()
