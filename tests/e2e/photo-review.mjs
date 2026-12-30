import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'

const baseline = process.argv.includes('--before')
const output = baseline ? 'lab/.cache/before-film' : 'dist'
const version = baseline ? 'antes' : 'depois'
const captures = join(tmpdir(), 'victor-costa-photo-review')
mkdirSync(captures, { recursive: true })
const server = await preview({
  build: { outDir: output },
  preview: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
})
const browser = await chromium.launch({ channel: 'chrome' })
const baseURL = server.resolvedUrls.local[0]
const targets = { film: '#gallery-film', about: '#mural-item-eu', gallery: '#gallery-print-1' }
const route = (item) => (item === 'film' ? 'gallery' : item)

async function openPhoto(page, section) {
  await page.goto('/' + route(section))
  await page.waitForFunction((key) => window.probe?.at === key, route(section))
  const target = page.locator(targets[section])
  await target.waitFor()
  await page.evaluate(() => document.fonts.ready)
  await target.click()
  const dialog = page.getByRole('dialog')
  await dialog.waitFor()
  await dialog.locator('img').evaluateAll((images) => Promise.all(images.map((image) => image.decode())))
  return dialog
}

async function seek(dialog, time) {
  await dialog.evaluate(async (element, milliseconds) => {
    for (const animation of element.getAnimations({ subtree: true })) {
      animation.pause()
      animation.currentTime = milliseconds
    }
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }, time)
}

async function capture(page, section) {
  const dialog = await openPhoto(page, section)
  await page.mouse.move(1, 1)
  await seek(dialog, 0)
  if (!baseline && section === 'film') await checkNegatives(dialog, '1')
  for (const time of [220, 480, 850, 1300]) {
    await seek(dialog, time)
    if (!baseline && section === 'about') {
      assert.equal(await dialog.locator('img').evaluate((img) => img.getAnimations().length), 0)
    }
    await page.screenshot({ path: `${captures}/${section}-${version}-${time}.png` })
  }
  if (!baseline && section === 'film') await checkNegatives(dialog, '0')
  const filters = await dialog
    .locator('img')
    .evaluateAll((images) => images.map((img) => getComputedStyle(img).filter))
  assert.equal(filters.length, section === 'film' ? 3 : 1)
  for (const filter of filters) {
    if (baseline && section === 'film') assert(filter.includes('invert(1)'))
    else assert(['none', 'grayscale(0)'].includes(filter))
  }
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'detached' })
  await page.locator(targets[section]).waitFor()
}

async function checkNegatives(dialog, opacity) {
  const layers = await dialog.locator('.line-negative').evaluateAll((nodes) =>
    nodes.map((node) => ({
      opacity: getComputedStyle(node).opacity,
      hidden: node.getAttribute('aria-hidden'),
    })),
  )
  assert.deepEqual(layers, Array(3).fill({ opacity, hidden: 'true' }))
}

async function outside(page, touch) {
  const stage = await page.locator('.stage').boundingBox()
  const y = stage.y + stage.height / 2
  if (touch) await page.touchscreen.tap(stage.x + 3, y)
  else await page.mouse.click(stage.x + 3, y)
}

async function testReturn(page, section, touch) {
  const dialog = await openPhoto(page, section)
  await seek(dialog, touch ? 250 : 680)
  await dialog
    .locator('img')
    .first()
    .evaluate((img) => img.click())
  assert(await dialog.isVisible())
  await outside(page, touch)
  await dialog.waitFor({ state: 'detached' })
  assert.equal(new URL(page.url()).pathname, '/' + route(section))
  await page.locator(targets[section]).waitFor()
  await outside(page, touch)
  await page.waitForFunction(() => location.pathname === '/' && window.probe.at === 'home')
  console.log(section, touch ? 'toque' : 'mouse', 'retorno OK')
}

async function measure(page, section) {
  const stats = await page.locator(targets[section]).evaluate(async (target) => {
    const samples = []
    let last = performance.now()
    const start = last
    target.click()
    while (last - start < 1400) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const now = performance.now()
      samples.push(now - last)
      last = now
    }
    samples.sort((a, b) => a - b)
    const percentile = (value) => samples[Math.ceil(samples.length * value) - 1].toFixed(1)
    const { calls, triangles, frames } = window.probe
    return { medianMs: percentile(0.5), p95Ms: percentile(0.95), calls, triangles, frames }
  })
  await page.waitForTimeout(500)
  const { frames, ...metrics } = stats
  assert.equal(await page.evaluate(() => window.probe.frames), frames)
  console.log(version, section, metrics)
  await page.keyboard.press('Escape')
  await page.locator(targets[section]).waitFor()
}

async function review(touch) {
  const page = await browser.newPage({
    baseURL,
    hasTouch: touch,
    isMobile: touch,
    viewport: touch ? { width: 320, height: 700 } : { width: 1080, height: 720 },
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('requestfailed', (request) => console.warn(request.url(), request.failure().errorText))
  for (const section of Object.keys(targets)) {
    if (baseline && section === 'gallery') continue
    if (!touch) {
      await capture(page, section)
      await measure(page, section)
    }
    if (!baseline) await testReturn(page, section, touch)
  }
  assert.deepEqual(errors, [])
  await page.close()
}

try {
  await review(false)
  if (!baseline) await review(true)
} finally {
  await browser.close()
  await server.close()
}
