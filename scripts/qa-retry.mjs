import { chromium } from 'playwright'
import sharp from 'sharp'

const browser = await chromium.launch({
  headless: false,
  args: [
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
  ],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
for (let i = 0; i < 80; i++) {
  const t = await page.evaluate(() => document.querySelector('.load-status')?.textContent ?? '')
  if (t.includes('199')) break
  await page.waitForTimeout(250)
}
// Let the camera settle fully.
await page.waitForTimeout(9000)
await page.mouse.move(720, 300)
await page.waitForTimeout(1500)
await page.screenshot({ path: '/tmp/r-z0.png' })
await page.keyboard.press('+')
await page.keyboard.press('+')
await page.waitForTimeout(6000)
await page.screenshot({ path: '/tmp/r-z1.png' })
await page.keyboard.press('0')
await page.waitForTimeout(6000)
await page.screenshot({ path: '/tmp/r-z2.png' })

async function diff(a, b) {
  const A = await sharp(a).greyscale().raw().toBuffer()
  const B = await sharp(b).greyscale().raw().toBuffer()
  let s = 0
  for (let i = 0; i < A.length; i++) s += Math.abs(A[i] - B[i])
  return +(s / A.length).toFixed(2)
}
console.log('zoom delta', await diff('/tmp/r-z0.png', '/tmp/r-z1.png'))
console.log('reset delta', await diff('/tmp/r-z0.png', '/tmp/r-z2.png'))

// Focus close timing with polling.
await page.mouse.click(770, 480)
for (let i = 0; i < 60; i++) {
  if (await page.evaluate(() => !!document.querySelector('.focus-ui'))) break
  await page.waitForTimeout(250)
}
await page.waitForTimeout(1500)
console.log('focus open title', await page.locator('.focus-title').textContent().catch(() => null))
const t0 = Date.now()
await page.keyboard.press('Escape')
let closed = false
for (let i = 0; i < 120; i++) {
  closed = await page.evaluate(() => !document.querySelector('.focus-ui'))
  if (closed) break
  await page.waitForTimeout(250)
}
console.log('closed', closed, 'after', Date.now() - t0, 'ms')
await page.waitForTimeout(1200)
console.log('chrome opacity', await page.evaluate(() => getComputedStyle(document.querySelector('.topbar')).opacity))
await browser.close()
