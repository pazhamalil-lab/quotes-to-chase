import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const APP_URL = process.env.APP_URL ?? 'https://quotes-to-chase.vercel.app'
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const OUT = 'evidence'
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const errors = []

function watch(page) {
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
}

// Sign-in at 375
{
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const page = await context.newPage()
  watch(page)
  await page.goto(APP_URL, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'Sign in' }).waitFor()
  await page.screenshot({ path: `${OUT}/05-signin-375.png`, fullPage: true })
  await context.close()
}

// Board at 1440 and 375
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  watch(page)
  await page.goto(APP_URL, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Harbourline Freight' }).click()
  await page.locator('article.quote-row').first().waitFor({ timeout: 25000 })
  await page.waitForTimeout(800)
  await page.evaluate(() => document.fonts.ready)

  const info = await page.evaluate(() => ({
    total: document.querySelector('.total-figure')?.textContent?.trim(),
    stats: Array.from(document.querySelectorAll('.stat-value')).map((n) => n.textContent?.trim()),
    rows: document.querySelectorAll('article.quote-row').length,
    oldRows: document.querySelectorAll('.band-hot article.quote-row').length,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    totalFontSize: getComputedStyle(document.querySelector('.total-figure')).fontSize,
    fonts: {
      bricolage: document.fonts.check('700 32px "Bricolage Grotesque"'),
      plex: document.fonts.check('400 16px "IBM Plex Sans"'),
      status: document.fonts.status,
    },
  }))
  console.log('desktop:', JSON.stringify(info))
  await page.screenshot({ path: `${OUT}/07-final-board-1440.png`, fullPage: true })

  await page.setViewportSize({ width: 375, height: 812 })
  await page.waitForTimeout(500)
  const mobile = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    tapCount: document.querySelectorAll('.quote-row .btn').length,
    minTap: Math.min(...Array.from(document.querySelectorAll('.quote-row .btn')).map((b) => Math.round(b.getBoundingClientRect().height))),
  }))
  console.log('mobile:', JSON.stringify(mobile))
  await page.screenshot({ path: `${OUT}/08-final-board-375.png`, fullPage: true })
  await context.close()
}

// Empty office at 375
{
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const page = await context.newPage()
  watch(page)
  await page.goto(APP_URL, { waitUntil: 'networkidle' })
  await page.locator('input[name=email]').fill('coordinator@nullarborfreight.com')
  await page.locator('input[name=password]').fill('ChaseDemo2026!')
  await page.getByRole('button', { name: 'Open the board' }).click()
  await page.getByRole('heading', { name: 'No open quotes' }).waitFor({ timeout: 25000 })
  console.log('empty figure:', await page.locator('.total-figure').innerText())
  console.log('empty shows $0:', (await page.locator('body').innerText()).includes('$0'))
  await page.screenshot({ path: `${OUT}/09-empty-375.png`, fullPage: true })
  await context.close()
}

// Board failure at 375
{
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const page = await context.newPage()
  watch(page)
  await page.route('**/rest/v1/board_rows*', (route) => route.abort())
  await page.goto(APP_URL, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Harbourline Freight' }).click()
  await page.getByRole('heading', { name: 'The board could not load' }).waitFor({ timeout: 25000 })
  console.log('error figure:', await page.locator('.total-figure').innerText())
  await page.screenshot({ path: `${OUT}/10-error-375.png`, fullPage: true })
  await context.close()
}

console.log('console errors:', errors.length ? JSON.stringify(errors) : 'none')
await browser.close()
