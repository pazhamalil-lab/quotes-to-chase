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
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

function log(label, value) {
  console.log(`${label}: ${value}`)
}

const response = await page.goto(APP_URL, { waitUntil: 'networkidle' })
log('status', response?.status())
log('title', await page.title())
log('url', page.url())
await page.screenshot({ path: `${OUT}/01-signin-1440.png` })

await page.getByRole('button', { name: 'Harbourline Freight' }).click()
await page.getByText('Money still waiting').waitFor({ timeout: 25000 })
await page.locator('article.quote-row').first().waitFor({ timeout: 25000 })
await page.waitForTimeout(800)

const totalBefore = await page.locator('.total-figure').innerText()
const stats = await page.locator('.stat-value').allInnerTexts()
const rowCount = await page.locator('article.quote-row').count()
const oldCount = await page.locator('.band-hot article.quote-row').count()
const freshCount = await page.locator('article.quote-row').count() - oldCount
log('total', totalBefore)
log('stats (open/past ten/need amount)', stats.join(' / '))
log('rows', `${rowCount} (${oldCount} past ten, ${freshCount} recent)`)

const firstOld = page.locator('.band-hot article.quote-row').first()
log('first old row', (await firstOld.locator('.client-name').innerText()).replace(/\n/g, ' '))

const desktopMetrics = await page.evaluate(() => {
  const total = document.querySelector('.total-figure')
  const h2 = document.querySelector('.band-title')
  const row = document.querySelector('article.quote-row')
  return {
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    totalFontSize: total ? getComputedStyle(total).fontSize : null,
    bandTitleFontSize: h2 ? getComputedStyle(h2).fontSize : null,
    rowRadius: row ? getComputedStyle(row).borderRadius : null,
    bodyFont: getComputedStyle(document.body).fontFamily,
    headingFont: h2 ? getComputedStyle(h2).fontFamily : null,
  }
})
log('desktop metrics', JSON.stringify(desktopMetrics))
await page.screenshot({ path: `${OUT}/02-board-1440.png`, fullPage: true })

await page.setViewportSize({ width: 375, height: 812 })
await page.waitForTimeout(500)
const mobile = await page.evaluate(() => {
  const buttons = Array.from(document.querySelectorAll('.quote-row .btn'))
  const heights = buttons.map((button) => Math.round(button.getBoundingClientRect().height))
  const addButton = document.querySelector('.btn-add')
  return {
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    minTapHeight: heights.length ? Math.min(...heights) : null,
    tapCount: heights.length,
    addButtonName: addButton?.textContent?.trim(),
    addButtonWidth: addButton ? Math.round(addButton.getBoundingClientRect().width) : null,
  }
})
log('mobile metrics', JSON.stringify(mobile))
await page.screenshot({ path: `${OUT}/03-board-375.png`, fullPage: true })

await page.getByRole('button', { name: /Add quote/ }).first().click()
await page.getByPlaceholder('Pacific Fresh Produce').fill('Playwright Test Freight')
await page.getByPlaceholder('Sydney NSW').fill('Sydney NSW')
await page.getByPlaceholder('Melbourne VIC').fill('Perth WA')
await page.getByPlaceholder('4850').fill('1000')
await page.getByRole('button', { name: 'Add to the board' }).click()
await page.getByText('Quote added to the board.').waitFor({ timeout: 15000 })
await page.waitForTimeout(600)
const totalAfterAdd = await page.locator('.total-figure').innerText()
log('total after adding $1,000 quote', totalAfterAdd)

const testRow = page.locator('article.quote-row', { hasText: 'Playwright Test Freight' })
await testRow.getByRole('button', { name: /Mark .* as won/ }).click()
await page.getByRole('button', { name: 'Yes, it is won' }).click()
await page.getByText(/Won — .* left the total/).waitFor({ timeout: 15000 })
await page.waitForTimeout(800)
const totalAfterWon = await page.locator('.total-figure').innerText()
const remaining = await page.locator('article.quote-row', { hasText: 'Playwright Test Freight' }).count()
log('total after marking it won', totalAfterWon)
log('test row still on board', remaining)
await page.screenshot({ path: `${OUT}/04-after-won-375.png`, fullPage: true })

log('console errors', errors.length ? JSON.stringify(errors) : 'none')

await browser.close()
