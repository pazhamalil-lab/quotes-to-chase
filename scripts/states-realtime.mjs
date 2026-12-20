import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const APP_URL = process.env.APP_URL ?? 'https://quotes-to-chase.vercel.app'
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const OUT = 'evidence'
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ executablePath: CHROME, headless: true })

async function loginDemo(page, office = 'Harbourline Freight') {
  await page.goto(APP_URL, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: office }).click()
  await page.locator('article.quote-row').first().waitFor({ timeout: 25000 })
  await page.waitForTimeout(400)
}

// 1. Empty office state
{
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const page = await context.newPage()
  await page.goto(APP_URL, { waitUntil: 'networkidle' })
  await page.locator('input[name=email]').fill('coordinator@nullarborfreight.com')
  await page.locator('input[name=password]').fill('ChaseDemo2026!')
  await page.getByRole('button', { name: 'Open the board' }).click()
  await page.getByRole('heading', { name: 'No open quotes' }).waitFor({ timeout: 25000 })
  const figure = await page.locator('.total-figure').innerText()
  const hasZero = (await page.locator('body').innerText()).includes('$0')
  console.log('empty office total text:', figure)
  console.log('empty office shows $0:', hasZero)
  console.log('empty office rows:', await page.locator('article.quote-row').count())
  await page.screenshot({ path: `${OUT}/09-empty-375.png`, fullPage: true })
  await context.close()
}

// 2. Board failure state, with the rows request blocked
{
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const page = await context.newPage()
  await page.route('**/rest/v1/board_rows*', (route) => route.abort())
  await page.goto(APP_URL, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Harbourline Freight' }).click()
  await page.getByRole('heading', { name: 'The board could not load' }).waitFor({ timeout: 25000 })
  const figure = await page.locator('.total-figure').innerText()
  console.log('error state total text:', figure)
  console.log('error state rows:', await page.locator('article.quote-row').count())
  await page.screenshot({ path: `${OUT}/10-error-375.png`, fullPage: true })
  await context.close()
}

// 3. Two phones agree: realtime update without a refresh
{
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const pageA = await ctxA.newPage()
  const pageB = await ctxB.newPage()
  await loginDemo(pageA)
  await loginDemo(pageB)

  const rowB = pageB.locator('article.quote-row', { hasText: 'Ironbark Timber' })
  await rowB.waitFor()
  console.log('second phone before:', await rowB.locator('.stage-badge').innerText())

  const rowA = pageA.locator('article.quote-row', { hasText: 'Ironbark Timber' })
  await rowA.getByRole('button', { name: /Log a call/ }).click()
  await pageA.getByRole('dialog').getByRole('button', { name: 'Log call' }).click()
  await pageA.getByText(/Call logged/).waitFor({ timeout: 15000 })

  const started = Date.now()
  await rowB.getByText('Chasing', { exact: true }).waitFor({ timeout: 10000 })
  console.log('second phone after:', await rowB.locator('.stage-badge').innerText())
  console.log('realtime observed in ms:', Date.now() - started)
  await pageB.screenshot({ path: `${OUT}/11-realtime-390.png`, fullPage: true })

  // 4. Fonts really loaded, not just declared
  const fonts = await pageA.evaluate(async () => {
    await document.fonts.ready
    return {
      status: document.fonts.status,
      bricolage: document.fonts.check('700 32px "Bricolage Grotesque"'),
      plex: document.fonts.check('16px "IBM Plex Sans"'),
      headingFamily: getComputedStyle(document.querySelector('.band-title')).fontFamily,
    }
  })
  console.log('fonts:', JSON.stringify(fonts))

  await ctxA.close()
  await ctxB.close()
}

await browser.close()
