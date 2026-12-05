import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: false, args: ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
for (let i = 0; i < 80; i++) { if ((await page.evaluate(() => document.querySelector('.load-status')?.textContent ?? '')).includes('199')) break; await page.waitForTimeout(250) }
await page.waitForTimeout(5000)
await page.mouse.click(770, 480)
for (let i = 0; i < 60; i++) { if (await page.evaluate(() => !!document.querySelector('.focus-ui'))) break; await page.waitForTimeout(250) }
await page.waitForTimeout(1500)
await page.keyboard.press('Escape')
for (let i = 0; i < 30; i++) {
  const s = await page.evaluate(() => ({
    t: Math.round(performance.now()),
    ui: !!document.querySelector('.focus-ui'),
    cls: document.querySelector('.app').className,
    op: getComputedStyle(document.querySelector('.topbar')).opacity,
  }))
  console.log(JSON.stringify(s))
  if (!s.ui && +s.op > 0.99) break
  await page.waitForTimeout(500)
}
await browser.close()
