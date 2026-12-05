import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: false, args: ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
for (let i = 0; i < 80; i++) { if ((await page.evaluate(() => document.querySelector('.load-status')?.textContent ?? '')).includes('199')) break; await page.waitForTimeout(250) }
await page.waitForTimeout(4000)
await page.keyboard.press('/')
await page.keyboard.type('qzxqzx')
for (let i = 0; i < 10; i++) {
  const s = await page.evaluate(() => {
    const app = document.querySelector('.app')
    const scene = document.querySelector('.scene')
    const es = document.querySelector('.empty-state')
    return {
      cls: app.className,
      filter: scene ? getComputedStyle(scene).filter : null,
      empty: es ? {
        display: getComputedStyle(es).display,
        opacity: getComputedStyle(es).opacity,
        animation: getComputedStyle(es).animationName + ' ' + getComputedStyle(es).animationDuration,
        rect: es.getBoundingClientRect().toJSON(),
        z: getComputedStyle(es).zIndex,
      } : null,
      count: document.querySelector('.search-count')?.textContent,
    }
  })
  console.log(i, JSON.stringify(s))
  await page.waitForTimeout(1000)
}
await page.screenshot({ path: '/tmp/e-empty-5s.png' })
await browser.close()
