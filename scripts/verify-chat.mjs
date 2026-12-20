import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const APP_URL = process.env.APP_URL ?? 'http://127.0.0.1:5173/'
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const OUT = 'evidence'
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
const errors = []
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

async function botReplyCount() {
  return page.locator('.chat-bubble-bot').count()
}

async function waitForReply(previousCount, needle) {
  await page.waitForFunction(
    ({ count, text }) => {
      const bubbles = Array.from(document.querySelectorAll('.chat-bubble-bot'))
      return bubbles.length > count && bubbles.slice(count).some((b) => (b.textContent ?? '').includes(text))
    },
    { count: previousCount, text: needle },
    { timeout: 20000 },
  )
}

const response = await page.goto(APP_URL, { waitUntil: 'networkidle' })
console.log('status:', response?.status(), 'title:', await page.title())
await page.getByRole('heading', { name: 'Sign in' }).waitFor()

const launcher = page.getByRole('button', { name: /Open Freight Desk Works help chat/ })
await launcher.waitFor()
const box = await launcher.boundingBox()
console.log('launcher on sign-in page:', JSON.stringify(box))
await page.screenshot({ path: `${OUT}/13-chat-closed-signin-1440.png` })

await launcher.click()
await page.getByRole('dialog', { name: 'Freight Desk Works help chat' }).waitFor()
await page.waitForTimeout(400)
console.log('chat title:', await page.locator('.chat-title').innerText())
console.log('chat subtitle:', await page.locator('.chat-subtitle').innerText())
await page.screenshot({ path: `${OUT}/14-chat-open-signin-1440.png` })

await page.locator('#help-chat-input').fill('How much does setup cost?')
await page.locator('.chat-send').click()
await waitForReply(1, '$1,000')
const pricingReply = await page.locator('.chat-bubble-bot').last().innerText()
console.log('pricing reply starts:', JSON.stringify(pricingReply.slice(0, 120)))
console.log('pricing reply mentions $400:', pricingReply.includes('$400'))
await page.waitForTimeout(600)
await page.screenshot({ path: `${OUT}/15-chat-pricing-1440.png` })

// Unknown question -> fallback -> name -> email -> saved lead
let count = await botReplyCount()
await page.locator('#help-chat-input').fill('Do you offer a refund?')
await page.locator('.chat-send').click()
await waitForReply(count, 'Could I start with your name?')
console.log('fallback asks for name: yes')

count = await botReplyCount()
await page.locator('#help-chat-input').fill('Test Lead')
await page.locator('.chat-send').click()
await waitForReply(count, "What's the best email address")
console.log('asks for email: yes')

count = await botReplyCount()
await page.locator('#help-chat-input').fill('test.lead@example.com')
await page.locator('.chat-send').click()
await waitForReply(count, "I've saved your question")
console.log('lead saved reply: yes')
await page.waitForTimeout(600)
await page.screenshot({ path: `${OUT}/16-chat-lead-1440.png` })

await page.getByRole('button', { name: 'Close chat' }).click()
await page.getByRole('button', { name: 'Harbourline Freight' }).click()
await page.locator('article.quote-row').first().waitFor({ timeout: 25000 })
await page.waitForTimeout(600)
console.log('board total after restore:', await page.locator('.total-figure').innerText())
console.log('board rows after restore:', await page.locator('article.quote-row').count())

await page.getByRole('button', { name: /Open Freight Desk Works help chat/ }).click()
count = await botReplyCount()
await page.locator('#help-chat-input').fill('How long does setup take?')
await page.locator('.chat-send').click()
await waitForReply(count, 'Two weeks')
console.log('board chat reply includes Two weeks: yes')
await page.waitForTimeout(600)
await page.screenshot({ path: `${OUT}/17-chat-on-board-1440.png` })

await page.setViewportSize({ width: 375, height: 812 })
await page.waitForTimeout(500)
const mobile = await page.evaluate(() => {
  const launcherEl = document.querySelector('.chat-launcher')
  const panel = document.querySelector('.chat-panel')
  const r = launcherEl?.getBoundingClientRect()
  const p = panel?.getBoundingClientRect()
  return {
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    launcher: r ? { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) } : null,
    panel: p ? { left: Math.round(p.left), top: Math.round(p.top), right: Math.round(p.right), bottom: Math.round(p.bottom), width: Math.round(p.width), height: Math.round(p.height) } : null,
    inputFontSize: getComputedStyle(document.querySelector('#help-chat-input')).fontSize,
  }
})
console.log('mobile chat metrics:', JSON.stringify(mobile))
await page.screenshot({ path: `${OUT}/18-chat-mobile-375.png`, fullPage: false })

console.log('console errors:', errors.length ? JSON.stringify(errors) : 'none')
await browser.close()

