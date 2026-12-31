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
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error('CSP', event.violatedDirective, event.blockedURI)
    })
  })
  page.on('console', (message) => {
    if (message.text().startsWith('CSP ')) errors.push(message.text())
  })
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

async function noWebGLTest() {
  const page = await browser.newPage(options)
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : original.call(this, type, ...args)
    }
  })
  await page.goto('/')
  await page.locator('main').waitFor({ state: 'detached' })
  assert.match(await page.locator('#preloader').innerText(), /Revelando\.\.\. \d+%/)
  assert.equal(await page.locator('.fallback-hotspots').count(), 0)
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
  const resume = page.locator('#site-menu a[href="/curriculo.pdf"]')
  await resume.waitFor()
  assert.equal(await resume.getAttribute('target'), '_blank')
  const opened = page.waitForEvent('popup')
  await resume.click()
  const pdf = await opened
  await pdf.waitForURL('**/curriculo.pdf')
  assert.equal(await pdf.evaluate(() => document.contentType), 'application/pdf')
  await pdf.close()
  assert.equal(await page.locator('#site-menu').count(), 0)
  await page.close()
}

async function touchTest() {
  const page = await browser.newPage({
    ...options,
    viewport: { width: 320, height: 800 },
    hasTouch: true,
    isMobile: true,
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.locator('#gallery path').waitFor()
  await page.locator('#preloader').waitFor({ state: 'hidden' })
  const deck = page.locator('#turntable')
  const records = page.locator('#records')
  const deckBox = await deck.boundingBox()
  const recordsBox = await records.boundingBox()
  assert(deckBox.width >= 44 && deckBox.height >= 44, 'Área mínima de toque do toca-discos')
  assert(recordsBox.width >= 44 && recordsBox.height >= 44, 'Área mínima de toque dos discos')
  const recordsPath = await page.locator('#records path').getAttribute('d')
  assert(recordsPath && recordsPath.length > 20, 'Silhueta SVG das capas de vinil gerada')

  await deck.tap()
  await page.locator('#turntable[aria-pressed="true"]').waitFor()
  const credits = page.locator('main .stage [role=status]')
  await credits.filter({ hasText: 'Night on the Docks - Sax' }).waitFor()
  assert.match(await credits.innerText(), /Kevin MacLeod/)
  assert.match(await page.locator('footer').innerText(), /Victor Costa/)
  await credits.waitFor({ state: 'hidden', timeout: 3500 })
  assert.equal(await deck.getAttribute('aria-pressed'), 'true')
  assert.equal(new URL(page.url()).pathname, '/')
  await deck.press('Enter')
  await page.locator('#turntable[aria-pressed="false"]').waitFor()
  await credits.waitFor({ state: 'hidden' })

  // Trocar disco pela estante já baixa a agulha e mantém o estado ao visitar outra seção
  await records.tap({ position: { x: recordsBox.width / 2, y: recordsBox.height * 0.8 } })
  await page.locator('#turntable[aria-pressed="true"]').waitFor()
  await credits.filter({ hasText: 'Lost In The City' }).waitFor()
  assert.match(await credits.innerText(), /HoliznaCC0/)
  await page.locator('#projects').tap()
  await page.waitForFunction(() => location.pathname === '/projects')
  await page.locator('#back').tap()
  await page.locator('#turntable[aria-pressed="true"]').waitFor()
  await deck.tap()
  await page.locator('#turntable[aria-pressed="false"]').waitFor()

  // Na tela estreita, a extremidade da silhueta além do botão ainda aciona o alvo.
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.waitForTimeout(160)
  const point = await page.locator('#gallery path').evaluate((path) => {
    const box = path.getBoundingClientRect()
    const button = path.closest('button').getBoundingClientRect()
    const toLocal = path.getScreenCTM().inverse()
    for (let x = Math.floor(box.right) - 4; x > button.right + 4; x--) {
      for (let y = Math.ceil(box.top); y < box.bottom; y++) {
        if (path.isPointInFill(new DOMPoint(x, y).matrixTransform(toLocal))) return { x, y }
      }
    }
  })
  assert(point, 'Esperava uma parte da silhueta além do botão')
  await page.touchscreen.tap(point.x, point.y)
  await page.locator('#gallery-film').waitFor()
  assert.deepEqual(errors, [])
  await page.close()
}

async function isolatedContentTest() {
  const page = await browser.newPage(options)
  await page.route('**/content/gallery.json', (route) => route.fulfill({ json: { photos: [] } }))
  await page.goto('/gallery')
  await page.getByRole('alert').waitFor()
  await page.locator('#back').click()
  await page.locator('#about').click()
  await page.locator('#mural-item-eu').waitFor()
  assert.equal(await page.getByRole('alert').count(), 0)
  await page.route('**/content/mural.json', (route) => route.abort())
  await page.reload()
  await page.locator('.note').waitFor()
  await page.locator('#back').click()
  await page.locator('#projects').click()
  await page.getByRole('navigation', { name: 'Lista de projetos' }).waitFor()
  assert.equal(await page.getByRole('alert').count(), 0)
  await page.unroute('**/content/gallery.json')
  await page.route('**/content/projects.json', (route) => route.fulfill({ body: '[' }))
  await page.reload()
  await page.getByRole('alert').waitFor()
  await page.locator('#back').click()
  await page.locator('#gallery').click()
  await page.locator('#gallery-film').waitFor()
  await page.close()
}

try {
  await historyTest()
  console.log('Histórico, recarga, qualidade baixa e troca de orientação OK')
  await noWebGLTest()
  await failureTest()
  console.log('Falhas de GLB e conteúdo OK')
  await touchTest()
  console.log('Agulha do toca-discos e toque na extremidade do varal OK')
  await isolatedContentTest()
  console.log('Falhas independentes de conteúdo OK')
} finally {
  await browser.close()
  await server.close()
}
