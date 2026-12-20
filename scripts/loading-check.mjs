import { chromium } from 'playwright-core'
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true })
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } })
const page = await ctx.newPage()
const delay = async (route) => { await new Promise((r) => setTimeout(r, 5000)); await route.continue() }
await page.route('**/rest/v1/board_rows*', delay)
await page.route('**/rest/v1/office_waiting_total*', delay)
await page.goto('https://quotes-to-chase.vercel.app', { waitUntil: 'networkidle' })
await page.getByRole('button', { name: 'Harbourline Freight' }).click()
await page.getByText('Reading the board…').waitFor({ timeout: 10000 })
const info = await page.evaluate(() => ({
  figure: document.querySelector('.total-figure')?.textContent?.trim(),
  stats: Array.from(document.querySelectorAll('.stat-value')).map((n) => n.textContent?.trim()),
  skeletons: document.querySelectorAll('.skeleton-row').length,
  rows: document.querySelectorAll('article.quote-row').length,
}))
console.log(JSON.stringify(info))
await page.screenshot({ path: 'evidence/12-loading-375.png', fullPage: true })
await browser.close()
