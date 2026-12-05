import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: false, args: ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('console', m => { if (!m.text().includes('[vite]')) console.log('[console]', m.type(), m.text().slice(0, 120)) })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
for (let i = 0; i < 80; i++) { if ((await page.evaluate(() => document.querySelector('.load-status')?.textContent ?? '')).includes('199')) break; await page.waitForTimeout(250) }
await page.waitForTimeout(5000)
const st = () => page.evaluate(() => ({
  ui: !!document.querySelector('.focus-ui'),
  cls: document.querySelector('.focus-ui')?.className ?? null,
  app: document.querySelector('.app').className,
  active: document.activeElement?.tagName + ':' + (document.activeElement?.className ?? ''),
  op: getComputedStyle(document.querySelector('.topbar')).opacity,
}))
await page.mouse.click(770, 480)
for (let i = 0; i < 40; i++) { if ((await st()).ui) break; await page.waitForTimeout(250) }
console.log('opened', JSON.stringify(await st()))
await page.waitForTimeout(2000)
console.log('focus settle', JSON.stringify(await st()))
await page.keyboard.press('Escape')
for (let i = 0; i < 10; i++) { console.log('after esc', i, JSON.stringify(await st())); await page.waitForTimeout(700) }
await page.keyboard.press('Escape')
console.log('second esc pressed')
for (let i = 0; i < 10; i++) { console.log('after esc2', i, JSON.stringify(await st())); await page.waitForTimeout(700) }
await page.locator('.focus-close').click().catch(e => console.log('close click failed', e.message.slice(0,80)))
console.log('after close click pressed')
for (let i = 0; i < 14; i++) { console.log('after click', i, JSON.stringify(await st())); await page.waitForTimeout(700) }
await browser.close()
