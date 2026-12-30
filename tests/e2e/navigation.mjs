import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
const browser = await chromium.launch({ channel: 'chrome' })
const options = {
  baseURL: server.resolvedUrls.local[0],
  reducedMotion: 'reduce',
  viewport: { width: 768, height: 1024 },
}

async function historyTest() {
  const page = await browser.newPage(options)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/gallery?quality=low')
  assert.equal(await page.title(), 'Victor Costa')
  const film = page.locator('#gallery-film')
  await film.click()
  const dialog = page.getByRole('dialog')
  await dialog.waitFor()
  await page.goBack()
  await film.waitFor()
  await page.goForward()
  await dialog.waitFor()
  await page.reload()
  await dialog.waitFor()
  await page.keyboard.press('Escape')
  await film.waitFor()
  assert.equal(new URL(page.url()).search, '?quality=low')
  assert.equal(await page.evaluate(() => window.probe.dpr), 1)
  await page.locator('#back').click()
  await page.locator('#about').waitFor()
  await page.locator('#about').click()
  await page.locator('#mural-item-eu').click()
  await dialog.waitFor()
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.waitForFunction(
    () =>
      document.querySelector('[role="dialog"]')?.clientWidth === document.querySelector('.stage').clientWidth,
  )
  await page.keyboard.press('Escape')
  await page.locator('#mural-item-eu').waitFor()
  assert.deepEqual(errors, [])
  await page.close()
}

async function failureTest() {
  const page = await browser.newPage(options)
  await page.route('**/media/models/**', (route) => route.abort())
  await page.goto('/')
  await page.locator('.fallback-hotspots').waitFor()
  assert(await page.locator('#poster').isVisible())
  await page.locator('#projects').click()
  await page.locator('.terminal-fallback').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('#about').click()
  await page.locator('.note').waitFor()
  await page.route('**/content/about.json', (route) => route.fulfill({ status: 503, body: '' }))
  await page.reload()
  await page.getByRole('alert').waitFor()
  await page.locator('#menu-toggle').click()
  await page.locator('#site-menu').waitFor()
  await page.close()
}

try {
  await historyTest()
  console.log('Histórico, recarga, qualidade baixa e troca de orientação OK')
  await failureTest()
  console.log('Falhas de GLB e conteúdo OK')
} finally {
  await browser.close()
  await server.close()
}
