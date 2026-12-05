import { chromium } from 'playwright'
import sharp from 'sharp'

const args = [
  '--enable-unsafe-swiftshader',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--disable-features=CalculateNativeWinOcclusion',
]
const browser = await chromium.launch({ headless: false, args })
const results = []
const pass = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
}

async function ready(page) {
  for (let i = 0; i < 80; i++) {
    const s = await page.evaluate(() => ({
      text: document.querySelector('.load-status')?.textContent?.trim() ?? '',
      pre: !!document.querySelector('.preloader:not(.is-done)'),
    }))
    if (s.text.includes('199') && !s.pre) return
    await page.waitForTimeout(250)
  }
}

async function meanDiff(a, b) {
  const A = await sharp(a).greyscale().raw().toBuffer()
  const B = await sharp(b).greyscale().raw().toBuffer()
  let sum = 0
  const len = Math.min(A.length, B.length)
  for (let i = 0; i < len; i++) sum += Math.abs(A[i] - B[i])
  return sum / len
}

// ————— Desktop —————
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const logs = []
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await ready(page)
await page.screenshot({ path: '/tmp/qa-wall.png' })

// Zoom: capture three frames and compare pixel movement.
await page.mouse.move(720, 300)
await page.waitForTimeout(1500)
await page.screenshot({ path: '/tmp/qa-z0.png' })
await page.keyboard.press('+')
await page.keyboard.press('+')
await page.waitForTimeout(2600)
await page.screenshot({ path: '/tmp/qa-z1.png' })
await page.keyboard.press('0')
await page.waitForTimeout(2600)
await page.screenshot({ path: '/tmp/qa-z2.png' })
const zoomDelta = await meanDiff('/tmp/qa-z1.png', '/tmp/qa-z0.png')
const resetDelta = await meanDiff('/tmp/qa-z2.png', '/tmp/qa-z0.png')
pass('zoom in changes the view', zoomDelta > 2, `delta ${zoomDelta.toFixed(2)}`)
pass('reset restores the view', resetDelta < zoomDelta / 2, `reset ${resetDelta.toFixed(2)} vs zoom ${zoomDelta.toFixed(2)}`)

// Fullscreen via button and F key.
const fsButton = page.locator('.top-actions .icon-button')
await fsButton.click()
await page.waitForTimeout(800)
const fsOn = await page.evaluate(() => !!document.fullscreenElement)
const fsLabel = await fsButton.getAttribute('aria-label')
pass('fullscreen button enters fullscreen', fsOn, `aria-label="${fsLabel}"`)
await page.keyboard.press('f')
await page.waitForTimeout(800)
const fsOff = await page.evaluate(() => !document.fullscreenElement)
pass('F exits fullscreen', fsOff)

// Keyboard search.
await page.keyboard.press('/')
await page.waitForTimeout(200)
const focused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
pass('"/" focuses search', focused.includes('Search photographs'), focused)
await page.keyboard.type('harbor')
await page.waitForTimeout(1800)
const searchCount = await page.locator('.search-count').textContent().catch(() => null)
pass('search reports a result count', !!searchCount && /frames/.test(searchCount), String(searchCount))
await page.screenshot({ path: '/tmp/qa-search.png' })
await page.keyboard.press('Escape')
await page.waitForTimeout(600)
const afterEsc = await page.evaluate(() => ({
  value: document.querySelector('.search input')?.value,
  active: document.activeElement?.tagName,
}))
pass('Escape clears and blurs search', afterEsc.value === '' && afterEsc.active !== 'INPUT', JSON.stringify(afterEsc))

// Empty state.
await page.locator('.search input').click()
await page.keyboard.type('qzxqzx')
await page.waitForTimeout(1200)
const empty = await page.evaluate(() => ({
  visible: !!document.querySelector('.empty-state'),
  body: document.querySelector('.empty-state h2')?.textContent ?? '',
  count: document.querySelector('.search-count')?.textContent ?? '',
  dimmed: getComputedStyle(document.querySelector('.scene')).filter,
}))
pass('no-results empty state appears', empty.visible && /No frames/.test(empty.body), JSON.stringify(empty))
await page.screenshot({ path: '/tmp/qa-empty.png' })
await page.locator('.empty-reset').click()
await page.waitForTimeout(1200)
const restored = await page.evaluate(() => ({
  empty: !!document.querySelector('.empty-state'),
  value: document.querySelector('.search input')?.value,
  active: document.querySelector('.collection.is-active')?.textContent,
}))
pass('empty-state reset restores all frames', !restored.empty && restored.value === '', JSON.stringify(restored))

// Collection filter + hover readout.
await page.evaluate(() =>
  [...document.querySelectorAll('.collection')].find((b) => b.textContent.includes('Night Signals'))?.click()
)
await page.waitForTimeout(2600)
await page.mouse.move(770, 480)
await page.waitForTimeout(1500)
const night = await page.evaluate(() => ({
  active: document.querySelector('.collection.is-active')?.textContent?.replace(/\s+/g, ' ').trim(),
  title: document.querySelector('.hover-title')?.textContent ?? '',
  meta: document.querySelector('.hover-meta')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
}))
pass('collection filter activates and only shows that set', /Night Signals/.test(night.active) && /Night Signals/.test(night.meta), JSON.stringify(night))
await page.screenshot({ path: '/tmp/qa-night.png' })

// Focus open → navigate → close, at desktop speed.
await page.mouse.click(770, 480)
await page.waitForTimeout(400)
const focusOpen = await page.evaluate(() => ({
  ui: !!document.querySelector('.focus-ui'),
  title: document.querySelector('.focus-title')?.textContent ?? '',
  doc: document.title,
  dialog: document.querySelector('[role="dialog"]')?.getAttribute('aria-label') ?? '',
}))
pass('click opens focus view', focusOpen.ui && focusOpen.title.length > 0, JSON.stringify(focusOpen))
await page.waitForTimeout(1600)
await page.screenshot({ path: '/tmp/qa-focus.png' })
const titleBefore = focusOpen.title
await page.keyboard.press('ArrowRight')
await page.waitForTimeout(1600)
const titleAfter = await page.locator('.focus-title').textContent()
pass('arrow key navigates between photographs', !!titleAfter && titleAfter !== titleBefore, `${titleBefore} → ${titleAfter}`)
await page.keyboard.press('Escape')
await page.waitForTimeout(2200)
const closed = await page.evaluate(() => ({
  focus: !!document.querySelector('.focus-ui'),
  chrome: +getComputedStyle(document.querySelector('.topbar')).opacity,
  title: document.title,
}))
pass('Escape closes focus and restores chrome', !closed.focus && closed.chrome > 0.9, JSON.stringify(closed))
await page.screenshot({ path: '/tmp/qa-back.png' })

const noise = logs.filter(
  (l) =>
    !l.includes('[vite]') &&
    !l.includes('React DevTools') &&
    !l.includes('Download the React DevTools') &&
    !l.includes('404') &&
    !l.includes('THREE.Clock')
)
pass('no console or page errors', noise.length === 0, noise.join(' | '))
await page.close()

// ————— Mobile —————
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const mErrors = []
mobile.on('pageerror', (e) => mErrors.push(e.message))
await mobile.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await ready(mobile)
await mobile.screenshot({ path: '/tmp/qa-m-wall.png' })
await mobile.touchscreen.tap(250, 470)
await mobile.waitForTimeout(3000)
const mFocus = await mobile.evaluate(() => ({
  ui: !!document.querySelector('.focus-ui'),
  title: document.querySelector('.focus-title')?.textContent ?? '',
  overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
}))
pass('mobile tap opens focus view', mFocus.ui && mFocus.title.length > 0, JSON.stringify(mFocus))
await mobile.screenshot({ path: '/tmp/qa-m-focus.png' })
const mTitle = mFocus.title
await mobile.locator('.focus-nav--next').click()
await mobile.waitForTimeout(1800)
const mNext = await mobile.locator('.focus-title').textContent()
pass('mobile next button navigates', !!mNext && mNext !== mTitle, `${mTitle} → ${mNext}`)
await mobile.locator('.focus-close').click()
await mobile.waitForTimeout(2200)
const mClosed = await mobile.evaluate(() => !document.querySelector('.focus-ui'))
pass('mobile close returns to wall', mClosed)
pass('mobile has no page errors', mErrors.length === 0, mErrors.join(' | '))
await mobile.screenshot({ path: '/tmp/qa-m-back.png' })

await browser.close()

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
if (failed.length) process.exitCode = 1
