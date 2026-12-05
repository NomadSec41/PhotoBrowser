import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: false, args: ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
for (let i = 0; i < 100; i++) {
  const t = await page.evaluate(() => document.querySelector('.load-status')?.textContent ?? '')
  if (t.includes('199')) break
  await page.waitForTimeout(250)
}
await page.waitForTimeout(2500)
const frameLabel = () => page.evaluate(() => document.querySelector('.load-status')?.textContent?.replace(/\s+/g, ' ').trim())
console.log('all frames label:', await frameLabel())

// Hover, then switch collection: readout must clear.
await page.mouse.move(770, 480)
await page.waitForTimeout(1500)
console.log('hover before filter:', await page.evaluate(() => document.querySelector('.hover-title')?.textContent ?? null))
await page.evaluate(() => [...document.querySelectorAll('.collection')].find(b => b.textContent.includes('Night Signals'))?.click())
await page.waitForTimeout(2500)
console.log('label after filter:', await frameLabel())
console.log('hover after filter:', await page.evaluate(() => ({
  visible: document.querySelector('.hover-readout')?.classList.contains('is-visible'),
  title: document.querySelector('.hover-title')?.textContent ?? null,
})))

// Filtered search count.
await page.keyboard.press('/')
await page.keyboard.type('water')
await page.waitForTimeout(2500)
console.log('label while search:', await frameLabel())
console.log('search count:', await page.evaluate(() => document.querySelector('.search-count')?.textContent ?? null))
await page.screenshot({ path: '/tmp/s-search.png' })
await page.keyboard.press('Escape')
await page.waitForTimeout(500)

// Empty state pointer/click guard.
await page.locator('.search input').click()
await page.keyboard.type('qzxqzx')
for (let i = 0; i < 20; i++) {
  const ok = await page.evaluate(() => {
    const es = document.querySelector('.empty-state')
    return es && +getComputedStyle(es).opacity > 0.95
  })
  if (ok) break
  await page.waitForTimeout(500)
}
console.log('empty pointer:', await page.evaluate(() => ({
  scene: getComputedStyle(document.querySelector('.scene')).pointerEvents,
  filter: getComputedStyle(document.querySelector('.scene')).filter,
  emptyOpacity: getComputedStyle(document.querySelector('.empty-state')).opacity,
  label: document.querySelector('.load-status')?.textContent?.replace(/\s+/g, ' ').trim(),
})))
await page.screenshot({ path: '/tmp/s-empty.png' })
await page.locator('.empty-reset').click()
await page.waitForTimeout(1500)

// Focus and keyboard trap.
await page.mouse.click(770, 480)
for (let i = 0; i < 60; i++) { if (await page.evaluate(() => !!document.querySelector('.focus-ui'))) break; await page.waitForTimeout(250) }
await page.waitForTimeout(1500)
const tabStates = []
for (let i = 0; i < 6; i++) {
  await page.keyboard.press('Tab')
  tabStates.push(await page.evaluate(() => ({
    inDialog: !!document.activeElement?.closest?.('.focus-ui'),
    tag: document.activeElement?.tagName,
    cls: document.activeElement?.className,
  })))
}
console.log('tab trap:', JSON.stringify(tabStates))
const shiftTab = []
for (let i = 0; i < 3; i++) {
  await page.keyboard.press('Shift+Tab')
  shiftTab.push(await page.evaluate(() => ({ inDialog: !!document.activeElement?.closest?.('.focus-ui'), cls: document.activeElement?.className })))
}
console.log('shift-tab:', JSON.stringify(shiftTab))

// Close (software renderer can take a while).
await page.keyboard.press('Escape')
let closed = false
const t0 = Date.now()
for (let i = 0; i < 160; i++) {
  closed = await page.evaluate(() => !document.querySelector('.focus-ui'))
  if (closed) break
  await page.waitForTimeout(250)
}
console.log('closed:', closed, 'in', Date.now() - t0, 'ms; errors:', errors.length ? errors.join(' | ') : 'none')
await page.waitForTimeout(1000)
await page.screenshot({ path: '/tmp/s-back.png' })
await browser.close()
